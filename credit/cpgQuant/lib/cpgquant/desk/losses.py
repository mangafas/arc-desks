"""Expected loss, Basel IRB capital, IFRS 9 / CECL allowance, and SRT tranche expected loss."""
from __future__ import annotations

import math
from statistics import NormalDist

from .trace import OFF, Trace

N = NormalDist()


def expected_loss(pd, lgd, drawn, undrawn, ccf, trace: Trace = OFF) -> dict:
    ead = trace('EAD', 'drawn + CCF x undrawn', drawn + ccf * undrawn, drawn=drawn, undrawn=undrawn, ccf=ccf)
    el = trace('expected loss', 'PD x LGD x EAD', pd * lgd * ead, pd=pd, lgd=lgd)
    return {'ead': ead, 'expected_loss': el}


def irb_capital(pd, lgd, ead, maturity_years, sales_eur_m=None, large_financial=False, pd_floor=0.0,
                trace: Trace = OFF) -> dict:
    """Basel IRB corporate risk weight function (CRE31.5, with CRE31.7 and CRE31.8)."""
    pd = trace('PD', 'max(PD, floor)', max(pd, pd_floor), pd_floor=pd_floor)
    w = (1 - math.exp(-50 * pd)) / (1 - math.exp(-50))
    rho = 0.12 * w + 0.24 * (1 - w)
    trace('correlation', '0.12 x w + 0.24 x (1 - w), w = (1 - e^(-50 PD)) / (1 - e^(-50))', rho)
    if sales_eur_m is not None and sales_eur_m < 50:
        s = min(max(sales_eur_m, 5.0), 50.0)
        rho -= 0.04 * (1 - (s - 5) / 45)
        trace('SME firm-size adjustment', 'correlation - 0.04 x (1 - (S - 5) / 45)', rho, sales_eur_m=s)
    if large_financial:
        rho *= 1.25
        trace('financial institution multiplier', 'correlation x 1.25', rho)
    m = min(max(maturity_years, 1.0), 5.0)
    b = (0.11852 - 0.05478 * math.log(pd)) ** 2
    trace('maturity adjustment b', '(0.11852 - 0.05478 x ln PD)^2', b, maturity=m)
    stressed = N.cdf((N.inv_cdf(pd) + math.sqrt(rho) * N.inv_cdf(0.999)) / math.sqrt(1 - rho))
    trace('conditional PD at 99.9%', 'N[(G(PD) + sqrt(R) x G(0.999)) / sqrt(1 - R)]', stressed)
    k = (lgd * stressed - pd * lgd) * (1 + (m - 2.5) * b) / (1 - 1.5 * b)
    trace('K', '(LGD x conditional PD - PD x LGD) x (1 + (M - 2.5) b) / (1 - 1.5 b)', k, lgd=lgd)
    rw = 12.5 * k
    trace('risk weight', '12.5 x K', rw)
    out = {'correlation': rho, 'maturity_adjustment': b, 'k': k, 'risk_weight': rw, 'rwa': rw * ead,
           'unexpected_loss': k * ead, 'expected_loss': pd * lgd * ead}
    trace('RWA', 'risk weight x EAD', out['rwa'], ead=ead)
    return out


def ecl_allowance(framework, stage, cumulative_pd, lgd, ead, eir, trace: Trace = OFF) -> dict:
    """Loss allowance. cumulative_pd[i] is the probability of default by the end of year i + 1 over the
    remaining life; a final partial year is a fraction-weighted entry the caller supplies.

    IFRS 9 stage 1: 12-month ECL. Stage 2: lifetime ECL. Stage 3 (credit-impaired): lifetime ECL with
    default certain. CECL: lifetime ECL whatever the stage.
    """
    if framework not in ('ifrs9', 'cecl'):
        raise ValueError('framework is ifrs9 or cecl')
    if framework == 'ifrs9' and stage == 3:
        cumulative_pd = [1.0] * len(cumulative_pd)
    years = len(cumulative_pd) if framework == 'cecl' or stage in (2, 3) else min(1, len(cumulative_pd))
    trace('horizon', 'up to 12 months for IFRS 9 stage 1, otherwise the remaining life', years, framework=framework,
          stage=stage)
    by_year, prev = [], 0.0
    for i in range(years):
        marginal = cumulative_pd[i] - prev
        prev = cumulative_pd[i]
        loss = marginal * lgd * ead / (1 + eir) ** (i + 1)
        by_year.append(loss)
        trace(f'year {i + 1}', '(cumulative PD - previous) x LGD x EAD / (1 + EIR)^year', loss, marginal_pd=marginal)
    ecl = sum(by_year)
    trace('allowance', 'sum over the horizon', ecl)
    return {'horizon_years': years, 'by_year': by_year, 'ecl': ecl}


def _gauss_legendre(n=64):
    """Nodes and weights on [-1, 1] by Newton on the Legendre polynomial."""
    nodes, weights = [], []
    for i in range(1, n + 1):
        x = math.cos(math.pi * (i - 0.25) / (n + 0.5))
        for _ in range(100):
            p0, p1 = 1.0, x
            for k in range(2, n + 1):
                p0, p1 = p1, ((2 * k - 1) * x * p1 - (k - 1) * p0) / k
            dp = n * (x * p1 - p0) / (x * x - 1)
            dx = p1 / dp
            x -= dx
            if abs(dx) < 1e-15:
                break
        nodes.append(x)
        weights.append(2 / ((1 - x * x) * dp * dp))
    return nodes, weights


_GL = _gauss_legendre()


def tranche_expected_loss(pd, lgd, correlation, attachment, detachment, trace: Trace = OFF) -> dict:
    """Large homogeneous pool, one-factor Gaussian (the IRB model): expected loss of the [A, D] tranche
    as a fraction of tranche notional. Pool loss given the factor Z is
    L(Z) = LGD x N[(G(PD) - sqrt(rho) Z) / sqrt(1 - rho)]."""
    if not 0 <= attachment < detachment <= 1:
        raise ValueError('need 0 <= attachment < detachment <= 1')
    if not (0 <= pd <= 1 and 0 <= lgd <= 1 and 0 <= correlation <= 1):
        raise ValueError('PD, LGD and correlation must be between 0 and 1')

    thickness = detachment - attachment
    pool_el = trace('pool expected loss', 'PD x LGD', pd * lgd)

    def payoff(pool_loss):
        return min(max(pool_loss - attachment, 0.0), thickness)

    if attachment == 0 and detachment >= lgd:
        total = trace('full loss range', 'tranche absorbs all pool losses', pool_el)
    elif correlation == 0 or pd in (0, 1) or lgd == 0:
        total = trace('certain pool loss', 'tranche payoff at PD x LGD', payoff(pool_el))
    elif correlation == 1:
        total = trace('perfect correlation', 'PD x tranche payoff at LGD', pd * payoff(lgd))
    else:
        g = N.inv_cdf(pd)
        factor_loading = math.sqrt(correlation)
        residual_loading = math.sqrt(1 - correlation)

        # Split at the payoff kinks so each piece is smooth for Gauss-Legendre.
        low, high = 1e-12, 1 - 1e-12
        cuts = {low, 0.001, 0.01, 0.1, 0.5, 0.9, 0.99, 0.999, high}
        for level in (attachment, detachment):
            if 0 < level < lgd:
                z = (g - residual_loading * N.inv_cdf(level / lgd)) / factor_loading
                cuts.add(min(max(N.cdf(z), low), high))
        boundaries = sorted(cuts)
        total = 0.0
        for lower, upper in zip(boundaries, boundaries[1:]):
            midpoint, half_width = (lower + upper) / 2, (upper - lower) / 2
            for node, weight in zip(*_GL):
                z = N.inv_cdf(midpoint + half_width * node)
                pool_loss = lgd * N.cdf((g - factor_loading * z) / residual_loading)
                total += weight * half_width * payoff(pool_loss)
        trace('tranche loss given Z', 'min(max(L(Z) - A, 0), D - A)', None,
              attachment=attachment, detachment=detachment)

    el = trace('tranche expected loss', 'E[tranche loss] / (D - A)', total / thickness, correlation=correlation)
    return {'expected_loss_fraction': el, 'expected_loss_of_pool': total, 'pool_expected_loss': pool_el}

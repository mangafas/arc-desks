"""Rating actions that cpgData files under a company and that belong to another issuer with a similar name.

cpgData matched the names in Egan-Jones's SEC Rule 17g-7 file by their first words. Each issuer below has a file of its own there,
so its rows are known one by one. Left in, they read as the company moving many notches and back within weeks.
"""
OTHER_ISSUERS = {
    "BP": {
        "BP HH HOLDINGS LLC": (
            "2019-11-27 B+", "2020-05-14 B+", "2021-05-14 B+", "2022-02-23 B+", "2023-02-23 B+", "2023-07-26 B",
            "2024-07-26 B-", "2025-07-25 CCC+",
        ),
        "BP MIDSTREAM PARTNERS LP": (
            "2020-07-13 A", "2020-09-24 A", "2020-12-09 A", "2021-03-25 A", "2021-06-11 A", "2021-09-30 A",
            "2021-12-29 A", "2022-03-23 A", "2022-08-08 NR",
        ),
    },
    "CVS": {
        "CVS INTERMEDIATE LLC": (
            "2025-02-10 B", "2025-11-26 B",
        ),
    },
    "NEE": {
        "NEXTERA ENERGY PARTNERS LP": (
            "2020-04-22 CCC", "2020-10-09 B-", "2020-10-26 B-", "2021-04-13 B-", "2021-04-26 B", "2021-08-02 B",
            "2021-10-25 B", "2022-02-01 B", "2022-05-04 B", "2022-08-18 B", "2022-11-10 B", "2023-04-14 BB-",
            "2023-07-10 BB-", "2023-08-01 BB-", "2024-01-12 BB-", "2024-06-28 BB-", "2024-11-25 BB-",
        ),
    },
    "ORCL": {
        "ORACLE ELEVATOR COMPANY": (
            "2019-11-27 B+", "2020-06-02 B+", "2021-05-28 BB", "2021-05-28 BB", "2022-05-27 BB", "2022-05-27 BB",
            "2023-04-13 BB", "2023-05-23 BB", "2024-04-09 BB", "2024-05-20 BB", "2024-06-05 NR", "2024-06-28 NR",
        ),
    },
    "PSKY": {
        "PARAMOUNT GROUP, INC": (
            "2020-04-22 BBB-", "2020-10-14 BBB-", "2020-11-10 BBB-", "2021-03-02 BBB-", "2021-05-10 BBB-", "2021-08-11 BBB-",
            "2021-11-15 BBB-", "2022-03-29 BBB-", "2022-06-23 BBB-", "2022-09-22 BBB-", "2022-12-02 BBB-", "2023-05-04 BBB-",
            "2023-08-11 BBB-", "2023-11-14 BBB-", "2024-05-10 BBB-", "2024-11-22 BBB-",
        ),
    },
    "TGT": {
        "TARGETED LENDING CO., LLC": (
            "2019-08-30 NR", "2019-09-16 BBB-", "2020-08-28 BBB-", "2020-10-02 BBB-", "2021-10-01 BBB-", "2022-09-30 BBB-",
            "2022-11-30 BBB-", "2023-10-01 NR", "2023-11-30 BBB-", "2024-11-29 BB+", "2025-11-28 BB+",
        ),
    },
}
NOT_THEIRS = {(company, *row.split()) for company, issuers in OTHER_ISSUERS.items() for rows in issuers.values() for row in rows}

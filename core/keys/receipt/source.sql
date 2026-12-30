select id, iif(arc glob '[[]*' and json_valid(arc), arc, json_quote(arc)) as "arc [json]", key, type, source, input, output, ms, bytes, status, error, variant, ask_id, at,
	args as "args [json]", value as "value [json]", iif(args is null, 'false', 'true') as "kept [json]"
from receipts

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
providers;
id, name, base_url, auth_type('bearer' | 'token' | 'header' | 'query'),
    auth_header_name(e.g., "Authorization"), auth_value_template(e.g., "Bearer {{api_key}}"),
    api_key(encrypted, at, rest), is_active, sandbox_mode;
provider_actions--;
one;
row;
per;
action;
per;
provider: 'purchase', 'validate', 'get_plans', 'check_balance';
id, provider_id, action_type, method, path_template,
    request_body_template(JSONB), --what;
to;
send;
response_success_path, --e.g.;
"status"(dot - path, into, response, JSON);
response_success_value, --e.g.;
"success"(or, "true", or, a, numeric, code);
response_reference_path, --e.g.;
"reference";
or;
"data.id";
response_message_path--;
e.g.;
"message";
provider_plan_mappings--;
already;
basically;
data in your;
current;
code;
just;
formalize;
it;
id, provider_id, internal_plan_id, external_plan_payload(JSONB)--;
e.g.;
{
    "plan_id";
    "sme_mtn_1gb", "network_id";
    "mtn";
}
service_provider_config--;
the;
admin;
's actual on/off switch, per network/service;
id, service_type, network(nullable), active_provider_id;
//# sourceMappingURL=api_providers.js.map
#include "credential_plugin.h"

__attribute__((visibility("default")))
void custom_init_jsapis(void) {
    register_hyper_credential_jsapi();
}

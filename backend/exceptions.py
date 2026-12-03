from rest_framework.views import exception_handler as default_exception_handler


def api_exception_handler(exc, context):
    response = default_exception_handler(exc, context)
    if response is None:
        return None
    details = response.data
    if isinstance(details, dict) and "detail" in details and len(details) == 1:
        detail = str(details["detail"])
        fields = {}
    else:
        detail = "The request could not be completed."
        fields = details
    response.data = {
        "error": {
            "code": str(getattr(exc, "default_code", "api_error")),
            "detail": detail,
            "fields": fields,
        }
    }
    return response

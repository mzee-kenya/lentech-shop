from pathlib import Path

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("catalog.urls")),
    path("api/v1/", include("commerce.urls")),
    path("api/v1/", include("sellers.urls")),
    path("api/v1/", include("marketplace.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
]

from django.views.static import serve


def spa_view(request):
    index = Path(settings.FRONTEND_DIR) / "index.html"
    return HttpResponse(index.read_text(encoding="utf-8"), content_type="text/html")


urlpatterns += [
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
urlpatterns += [re_path(r"^.*$", spa_view)]

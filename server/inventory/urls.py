from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    LocationViewSet, SiteViewSet, VendorViewSet, 
    CircuitViewSet, CircuitFinancialsViewSet, ContractDetailsViewSet,
    CircuitOrderViewSet, OrderCommentViewSet,
    BillingAccountViewSet, InvoiceViewSet, InvoiceItemViewSet,
    AnalyticsView, UploadExcelView
)

router = DefaultRouter()
router.register(r'locations', LocationViewSet)
router.register(r'sites', SiteViewSet)
router.register(r'vendors', VendorViewSet)
router.register(r'circuits', CircuitViewSet)
router.register(r'financials', CircuitFinancialsViewSet)
router.register(r'contracts', ContractDetailsViewSet)
router.register(r'orders', CircuitOrderViewSet)
router.register(r'comments', OrderCommentViewSet)
router.register(r'billing-accounts', BillingAccountViewSet)
router.register(r'invoices', InvoiceViewSet)
router.register(r'invoice-items', InvoiceItemViewSet)

urlpatterns = [
    path('circuits/upload/', UploadExcelView.as_view(), name='circuit-upload'),
    path('analytics/spend-summary/', AnalyticsView.as_view(), name='spend-summary'),
    path('', include(router.urls)),
]

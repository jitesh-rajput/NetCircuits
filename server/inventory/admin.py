from django.contrib import admin
from .models import Location, Site, Vendor, Circuit, CircuitFinancials, ContractDetails, CircuitOrder, OrderComment, BillingAccount, Invoice, InvoiceItem

@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ('city', 'country', 'region')

@admin.register(Site)
class SiteAdmin(admin.ModelAdmin):
    list_display = ('name', 'address', 'location')

@admin.register(Vendor)
class VendorAdmin(admin.ModelAdmin):
    list_display = ('name',)

@admin.register(Circuit)
class CircuitAdmin(admin.ModelAdmin):
    list_display = ('circuit_id', 'type', 'vendor', 'status', 'bandwidth_mbps', 'billing_account')
    list_filter = ('status', 'type', 'vendor', 'billing_account')
    search_fields = ('circuit_id',)

@admin.register(CircuitFinancials)
class CircuitFinancialsAdmin(admin.ModelAdmin):
    list_display = ('circuit', 'base_cost', 'tax_percentage', 'other_cost', 'total_cost', 'currency')

@admin.register(ContractDetails)
class ContractDetailsAdmin(admin.ModelAdmin):
    list_display = ('coupa_number', 'circuit', 'contract_type', 'start_date', 'end_date', 'is_active')

@admin.register(CircuitOrder)
class CircuitOrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'order_type', 'circuit', 'current_stage', 'status', 'created_at')
    list_filter = ('order_type', 'status', 'current_stage')
    search_fields = ('circuit__circuit_id',)

@admin.register(OrderComment)
class OrderCommentAdmin(admin.ModelAdmin):
    list_display = ('order', 'stage', 'author', 'created_at')
    list_filter = ('stage', 'author')

@admin.register(BillingAccount)
class BillingAccountAdmin(admin.ModelAdmin):
    list_display = ('account_number', 'vendor', 'billing_cycle', 'currency')
    list_filter = ('billing_cycle', 'vendor')
    search_fields = ('account_number',)

@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ('invoice_number', 'billing_account', 'billing_period', 'total_amount', 'status', 'discrepancy_found')
    list_filter = ('status', 'discrepancy_found', 'billing_period')
    search_fields = ('invoice_number',)

@admin.register(InvoiceItem)
class InvoiceItemAdmin(admin.ModelAdmin):
    list_display = ('invoice', 'circuit', 'billed_amount', 'expected_amount', 'discrepancy_found')
    list_filter = ('discrepancy_found',)



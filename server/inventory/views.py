from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Sum, Count
from django_filters.rest_framework import DjangoFilterBackend
import openpyxl
from .models import Location, Site, Vendor, Circuit, CircuitFinancials, ContractDetails, CircuitOrder, OrderComment, BillingAccount, Invoice, InvoiceItem
from .serializers import (
    LocationSerializer, SiteSerializer, VendorSerializer, 
    CircuitSerializer, CircuitFinancialsSerializer, ContractDetailsSerializer,
    CircuitOrderSerializer, OrderCommentSerializer,
    BillingAccountSerializer, InvoiceSerializer, InvoiceItemSerializer
)

class LocationViewSet(viewsets.ModelViewSet):
    queryset = Location.objects.all()
    serializer_class = LocationSerializer

class SiteViewSet(viewsets.ModelViewSet):
    queryset = Site.objects.all()
    serializer_class = SiteSerializer

class VendorViewSet(viewsets.ModelViewSet):
    queryset = Vendor.objects.all()
    serializer_class = VendorSerializer

class CircuitViewSet(viewsets.ModelViewSet):
    queryset = Circuit.objects.all()
    serializer_class = CircuitSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['circuit_id', 'type', 'status', 'vendor__name', 'endpoint_a__location__city']

class CircuitFinancialsViewSet(viewsets.ModelViewSet):
    queryset = CircuitFinancials.objects.all()
    serializer_class = CircuitFinancialsSerializer

class ContractDetailsViewSet(viewsets.ModelViewSet):
    queryset = ContractDetails.objects.all()
    serializer_class = ContractDetailsSerializer

class AnalyticsView(APIView):
    def get(self, request, format=None):
        # 1. Total Spend by Region
        spend_by_region = CircuitFinancials.objects.values('circuit__endpoint_a__location__region').annotate(
            total_spend=Sum('total_cost')
        )
        
        # 2. Total Spend by Circuit Type
        spend_by_type = CircuitFinancials.objects.values('circuit__type').annotate(
            total_spend=Sum('total_cost'),
            count=Count('circuit')
        )
        
        # 3. Total Active Circuits vs Ceased
        status_counts = Circuit.objects.values('status').annotate(count=Count('id'))
        
        return Response({
            'spend_by_region': spend_by_region,
            'spend_by_type': spend_by_type,
            'status_counts': status_counts
        })

class UploadExcelView(APIView):
    def post(self, request, format=None):
        file = request.FILES.get('file')
        if not file:
            return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            wb = openpyxl.load_workbook(file)
            sheet = wb.active
            
            created_count = 0
            errors = []
            
            # Assuming header row: Circuit ID | Type | Vendor | Status | Bandwidth | Endpoint A | Endpoint B | Base Cost
            for i, row in enumerate(sheet.iter_rows(min_row=2, values_only=True)):
                if not row[0]: continue
                
                circuit_id, c_type, vendor_name, c_status, bandwidth, ep_a_name, ep_b_name, base_cost = row[:8]
                
                if Circuit.objects.filter(circuit_id=circuit_id).exists():
                    errors.append(f"Row {i+2}: Circuit ID {circuit_id} already exists.")
                    continue
                    
                vendor = Vendor.objects.filter(name=vendor_name).first()
                ep_a = Site.objects.filter(name=ep_a_name).first()
                ep_b = Site.objects.filter(name=ep_b_name).first()
                
                if not vendor or not ep_a or not ep_b:
                    errors.append(f"Row {i+2}: Vendor or Site not found in DB. Rejected.")
                    continue
                    
                circuit = Circuit.objects.create(
                    circuit_id=circuit_id, type=c_type, vendor=vendor, status=c_status,
                    bandwidth_mbps=bandwidth, endpoint_a=ep_a, endpoint_b=ep_b
                )
                if base_cost:
                    CircuitFinancials.objects.create(circuit=circuit, base_cost=base_cost, total_cost=base_cost)
                created_count += 1
                
            return Response({"message": f"Successfully created {created_count} circuits.", "errors": errors})
            
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

class CircuitOrderViewSet(viewsets.ModelViewSet):
    queryset = CircuitOrder.objects.all()
    serializer_class = CircuitOrderSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['status', 'order_type', 'circuit__circuit_id']

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.status == 'Completed':
            circuit = instance.circuit
            if instance.order_type == 'New':
                circuit.status = 'Active'
            elif instance.order_type == 'Cease':
                circuit.status = 'Ceased'
            circuit.save()
        elif instance.current_stage == 'Completed':
            instance.status = 'Completed'
            instance.save()
            circuit = instance.circuit
            if instance.order_type == 'New':
                circuit.status = 'Active'
            elif instance.order_type == 'Cease':
                circuit.status = 'Ceased'
            circuit.save()

class OrderCommentViewSet(viewsets.ModelViewSet):
    queryset = OrderComment.objects.all()
    serializer_class = OrderCommentSerializer

class BillingAccountViewSet(viewsets.ModelViewSet):
    queryset = BillingAccount.objects.all()
    serializer_class = BillingAccountSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['vendor__name']

class InvoiceViewSet(viewsets.ModelViewSet):
    queryset = Invoice.objects.all().order_by('-billing_period')
    serializer_class = InvoiceSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['status', 'billing_account__account_number', 'billing_period', 'discrepancy_found']

class InvoiceItemViewSet(viewsets.ModelViewSet):
    queryset = InvoiceItem.objects.all()
    serializer_class = InvoiceItemSerializer

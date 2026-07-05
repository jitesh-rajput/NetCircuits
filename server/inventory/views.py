from rest_framework import viewsets
from .models import Location, Site, Vendor, Circuit, CircuitFinancials, ContractDetails
from .serializers import (
    LocationSerializer, SiteSerializer, VendorSerializer, 
    CircuitSerializer, CircuitFinancialsSerializer, ContractDetailsSerializer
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

class CircuitFinancialsViewSet(viewsets.ModelViewSet):
    queryset = CircuitFinancials.objects.all()
    serializer_class = CircuitFinancialsSerializer

class ContractDetailsViewSet(viewsets.ModelViewSet):
    queryset = ContractDetails.objects.all()
    serializer_class = ContractDetailsSerializer

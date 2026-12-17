from __future__ import annotations

import math
from typing import Any

# Starter pilot registry coordinates (Fort Portal & Central Uganda pilot zones)
REGISTERED_PILOT_FARMS: list[dict[str, Any]] = [
    {
        "farm_id": "farm-fortportal-1",
        "farm_name": "Kabarole Rwenzori Poultry Hub",
        "district": "Fort Portal / Kabarole",
        "latitude": 0.6710,
        "longitude": 30.2750,
    },
    {
        "farm_id": "farm-fortportal-2",
        "farm_name": "Bukuuku Layer Collective",
        "district": "Fort Portal / Kabarole",
        "latitude": 0.6980,
        "longitude": 30.2420,
    },
    {
        "farm_id": "farm-fortportal-3",
        "farm_name": "Karambi Smallholder Growers",
        "district": "Fort Portal / Kabarole",
        "latitude": 0.6420,
        "longitude": 30.3120,
    },
    {
        "farm_id": "farm-kawempe-1",
        "farm_name": "Kawempe Farm",
        "district": "Kampala / Kawempe",
        "latitude": 0.3691,
        "longitude": 32.5668,
    },
    {
        "farm_id": "farm-wakiso-1",
        "farm_name": "Nansana Broiler Cluster",
        "district": "Wakiso",
        "latitude": 0.3652,
        "longitude": 32.5214,
    },
]


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    return 2.0 * radius_km * math.asin(min(1.0, math.sqrt(a)))


def evaluate_outbreak_risk_zones(
    origin_lat: float,
    origin_lon: float,
    radius_km: float = 15.0,
) -> dict[str, Any]:
    """
    Computes surrounding farms within `radius_km` of an outbreak coordinate and
    returns geospatial land-context risk notes (satellite imagery is context-only
    and never counts indoor poultry).
    """
    nearby: list[dict[str, Any]] = []
    for farm in REGISTERED_PILOT_FARMS:
        dist = haversine_km(origin_lat, origin_lon, farm["latitude"], farm["longitude"])
        if dist <= radius_km:
            nearby.append(
                {
                    **farm,
                    "distance_km": round(dist, 2),
                    "risk_zone": "Inner Watch (<=5km)" if dist <= 5.0 else "Buffer Surveillance (<=15km)",
                }
            )
    nearby.sort(key=lambda item: item["distance_km"])
    return {
        "radius_km": radius_km,
        "farms_at_risk": nearby,
        "nearby_count": len(nearby),
        "geospatial_note": (
            "GIS/satellite coordinates verify farm perimeter and district proximity only; "
            "indoor bird counts come from house logs and Computer Vision sessions."
        ),
    }

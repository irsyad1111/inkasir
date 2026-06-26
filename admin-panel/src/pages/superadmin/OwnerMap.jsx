import React, { useState, useEffect } from 'react';
import { Card, Spin, Button, Row, Col, Space, Tag } from 'antd';
import { ReloadOutlined, EnvironmentOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function OwnerMap() {
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/tenants', {
        params: { per_page: 1000 }
      });
      // Filter tenants that have valid latitude & longitude
      const withLocation = (data.data || []).filter(
        (t) => t.latitude !== null && t.longitude !== null && !isNaN(parseFloat(t.latitude)) && !isNaN(parseFloat(t.longitude))
      );
      setTenants(withLocation);
    } catch (error) {
      console.error('Failed to fetch store owner locations:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const generateSrcDoc = (tenantsList) => {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
        <style>
          html, body, #map { height: 100%; margin: 0; padding: 0; }
          .leaflet-popup-content-wrapper {
            border-radius: 12px;
            box-shadow: 0 4px 16px rgba(42, 28, 21, 0.15);
            border: 1px solid #F4EAE1;
          }
          .leaflet-popup-content {
            margin: 12px 16px;
          }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          // Initialize map layers
          const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          });

          const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
          });

          const dark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 20
          });

          const map = L.map('map', {
            center: [-2.5, 118.0],
            zoom: 5,
            layers: [osm] // default layer
          });

          const baseMaps = {
            "Standard Map": osm,
            "Satellite View": satellite,
            "Dark Mode": dark
          };

          L.control.layers(baseMaps).addTo(map);

          const tenants = ${JSON.stringify(tenantsList)};
          
          if (tenants.length > 0) {
            const bounds = [];
            tenants.forEach(tenant => {
              const lat = parseFloat(tenant.latitude);
              const lng = parseFloat(tenant.longitude);
              
              if (!isNaN(lat) && !isNaN(lng)) {
                const marker = L.marker([lat, lng]).addTo(map);
                const statusColor = tenant.status === 'active' ? '#10B981' : (tenant.status === 'trial' ? '#F97316' : '#EF4444');
                
                marker.bindPopup(\`
                  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size: 13px; line-height: 1.6; min-width: 200px; color: #2A1C15;">
                    <strong style="font-size: 15px; color: #FF750F; display: block; margin-bottom: 6px;">\${tenant.name}</strong>
                    <div style="margin-bottom: 4px;"><b>Slug:</b> \${tenant.slug}</div>
                    <div style="margin-bottom: 4px;"><b>Email:</b> \${tenant.email}</div>
                    <div style="margin-bottom: 6px;"><b>Telepon:</b> \${tenant.phone || '-'}</div>
                    <div>
                      <span style="background: \${statusColor}1A; color: \${statusColor}; padding: 2px 8px; border-radius: 6px; font-weight: 800; font-size: 10px; text-transform: uppercase; border: 1px solid \${statusColor}33;">
                        \${tenant.status}
                      </span>
                    </div>
                  </div>
                \`);
                bounds.push([lat, lng]);
              }
            });
            
            if (bounds.length > 0) {
              map.fitBounds(bounds, { padding: [50, 50] });
            }
          }
        </script>
      </body>
      </html>
    `;
  };

  return (
    <div style={{ padding: '4px', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="page-toolbar" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0 }}>Peta Lokasi Toko / Owner</h2>
          <p style={{ color: '#888', margin: 0 }}>Memantau persebaran geografis toko owner yang terdaftar di platform secara real-time.</p>
        </div>
        <Space>
          <Tag color="orange" style={{ fontWeight: 600, padding: '4px 8px' }}>
            {tenants.length} Toko Terpetakan
          </Tag>
          <Button type="primary" icon={<ReloadOutlined />} onClick={fetchTenants} loading={loading}>
            Muat Ulang
          </Button>
        </Space>
      </div>

      <Card 
        style={{ flex: 1, minHeight: '68vh', display: 'flex', flexDirection: 'column', borderRadius: 16 }}
        styles={{ body: { flex: 1, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' } }}
      >
        {loading ? (
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
            <Space direction="vertical" align="center">
              <Spin size="large" />
              <span style={{ color: '#A39081', fontWeight: 600 }}>Memuat peta persebaran lokasi...</span>
            </Space>
          </div>
        ) : tenants.length === 0 ? (
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
            <Space direction="vertical" align="center" style={{ textAlign: 'center' }}>
              <EnvironmentOutlined style={{ fontSize: 48, color: '#D1D5DB' }} />
              <h3 style={{ margin: '8px 0 4px', color: '#4B5563' }}>Belum Ada Data Lokasi</h3>
              <p style={{ color: '#9CA3AF', maxWidth: 300, margin: 0 }}>
                Belum ada owner toko yang menyinkronkan koordinat GPS dari aplikasi mobile mereka.
              </p>
            </Space>
          </div>
        ) : (
          <iframe
            title="Peta Lokasi Owner"
            srcDoc={generateSrcDoc(tenants)}
            style={{ border: 'none', width: '100%', height: '70vh', flex: 1, borderRadius: 16 }}
          />
        )}
      </Card>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { createBrowserClient } from '@/lib/db';
import { Navigation } from '@/components/Navigation';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface Insight {
  id: string;
  type: string;
  title: string;
  summary: string;
  data?: any;
  severity: string;
  acknowledged: boolean;
  created_at: string;
}

export default function InsightsPage() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  useEffect(() => {
    checkAuth();
    fetchInsights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function checkAuth() {
    const supabase = createBrowserClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = '/auth/login';
    }
  }

  async function fetchInsights() {
    try {
      const params = new URLSearchParams();
      if (filter === 'unread') params.append('acknowledged', 'false');
      if (filter === 'read') params.append('acknowledged', 'true');
      
      const res = await fetch(`/api/insights?${params}`);
      if (res.ok) {
        const data = await res.json();
        setInsights(data.insights || []);
        setError('');
      } else setError('Analisis belum bisa dimuat.');
    } catch (error) {
      setError('Analisis belum bisa dimuat.');
    } finally {
      setLoading(false);
    }
  }

  async function generateInsights(useAI: boolean = false) {
    try {
      setGenerating(true);
      setError('');
      const res = await fetch(useAI ? '/api/insights?ai=true' : '/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (res.ok) {
        await fetchInsights();
      } else setError(res.status === 429 ? 'Batas pemakaian AI tercapai. Coba lagi nanti.' : 'Tindakan belum berhasil. Coba lagi.');
    } catch (error) {
      setError('Analisis belum bisa dibuat. Coba lagi.');
    } finally {
      setGenerating(false);
    }
  }

  async function markAsRead(id: string) {
    try {
      const res = await fetch(`/api/insights/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acknowledged: true }),
      });
      
      if (res.ok) {
        await fetchInsights();
      } else setError(res.status === 429 ? 'Batas pemakaian AI tercapai. Coba lagi nanti.' : 'Tindakan belum berhasil. Coba lagi.');
    } catch (error) {
      console.error('Error marking insight as read:', error);
    }
  }

  async function deleteInsight(id: string) {
    try {
      const res = await fetch(`/api/insights/${id}`, {
        method: 'DELETE',
      });
      
      if (res.ok) {
        await fetchInsights();
      } else setError(res.status === 429 ? 'Batas pemakaian AI tercapai. Coba lagi nanti.' : 'Tindakan belum berhasil. Coba lagi.');
    } catch (error) {
      console.error('Error deleting insight:', error);
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'danger';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'default';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'anomaly': return '⚠️';
      case 'trend': return '📊';
      case 'budget': return '🎯';
      case 'goal': return '🏆';
      case 'recommendation': return '💡';
      default: return '📌';
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
        <Navigation />
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
            <p className="text-muted">Memuat analisis…</p>
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = insights.filter(i => !i.acknowledged).length;

  return (
    <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {error && <p className="error-message mb-3" role="alert">{error} <button className="underline" onClick={fetchInsights}>Muat ulang</button></p>}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="page-title">Analisis</h1>
              <p className="text-muted mt-1">Lihat pola pengeluaran dan temuan keuangan.</p>
            </div>
            <div className="flex space-x-3">
              <Button 
                onClick={() => generateInsights(false)} 
                variant="outline"
                isLoading={generating}
                disabled={generating}
              >
                Analisis data
              </Button>
              <Button 
                onClick={() => generateInsights(true)} 
                variant="primary"
                isLoading={generating}
                disabled={generating}
              >
                Analisis AI
              </Button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex space-x-4 border-b border-line">
            <button
              onClick={() => setFilter('all')}
              className={`pb-3 px-4 font-medium transition-colors ${
                filter === 'all'
                  ? 'border-b-2 border-accent text-accent'
                  : 'text-muted hover:text-muted'
              }`}
            >
              Semua ({insights.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`pb-3 px-4 font-medium transition-colors ${
                filter === 'unread'
                  ? 'border-b-2 border-accent text-accent'
                  : 'text-muted hover:text-muted'
              }`}
            >
              Belum dibaca ({unreadCount})
            </button>
            <button
              onClick={() => setFilter('read')}
              className={`pb-3 px-4 font-medium transition-colors ${
                filter === 'read'
                  ? 'border-b-2 border-accent text-accent'
                  : 'text-muted hover:text-muted'
              }`}
            >
              Sudah dibaca ({insights.length - unreadCount})
            </button>
          </div>
        </div>

        {/* Insights List */}
        {insights.length === 0 ? (
          <Card>
            <div className="text-center py-12 text-muted">
              <div className="text-6xl mb-4">💡</div>
              <p className="text-lg mb-2">Belum ada temuan</p>
              <p className="text-sm mb-6">Jalankan analisis untuk melihat pola dan saran.</p>
              <div className="flex justify-center space-x-3">
                <Button onClick={() => generateInsights(false)} variant="outline">
                  Analisis cepat
                </Button>
                <Button onClick={() => generateInsights(true)} variant="primary">
                  Analisis AI
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {insights.map((insight) => (
              <Card key={insight.id} hover className={!insight.acknowledged ? 'border-l-4 border-l-blue-600' : ''}>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <span className="text-2xl">{getTypeIcon(insight.type)}</span>
                      <div className="flex items-center space-x-2">
                        <Badge variant={getSeverityColor(insight.severity)}>
                          {insight.severity}
                        </Badge>
                        <Badge variant="default">{insight.type}</Badge>
                        {!insight.acknowledged && (
                          <Badge variant="info">Baru</Badge>
                        )}
                      </div>
                      <span className="text-sm text-muted">
                        {new Date(insight.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-xl font-semibold text-ink mb-2">
                      {insight.title}
                    </h3>

                    <p className="text-muted mb-4">
                      {insight.summary}
                    </p>

                    {insight.data && Object.keys(insight.data).length > 0 && (
                      <div className="bg-paper p-4 rounded-lg mb-4">
                        <p className="text-sm font-medium text-muted mb-2">Rincian:</p>
                        <div className="space-y-1 text-sm text-muted">
                          {Object.entries(insight.data).map(([key, value]) => (
                            <div key={key} className="flex justify-between">
                              <span className="capitalize">{key.replace(/_/g, ' ')}:</span>
                              <span className="font-semibold">
                                {typeof value === 'number' 
                                  ? value.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                                  : String(value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex space-x-2">
                      {!insight.acknowledged && (
                        <Button
                          onClick={() => markAsRead(insight.id)}
                          variant="primary"
                          size="sm"
                        >
                          Tandai dibaca
                        </Button>
                      )}
                      <Button
                        onClick={() => deleteInsight(insight.id)}
                        variant="outline"
                        size="sm"
                      >
                        Hapus temuan
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Info Card */}
        <Card className="mt-8 bg-sage border-line">
          <div className="flex items-start space-x-4">

            <div>
              <h3 className="text-lg font-semibold text-ink mb-2">Cara analisis bekerja</h3>
              <div className="text-sm text-muted space-y-2">
                <p>
                  <strong>Analisis cepat:</strong> Mendeteksi anomali, tren, dan risiko anggaran.
                </p>
                <p>
                  <strong>Analisis AI:</strong> Menambahkan penjelasan dan saran berdasarkan ringkasan data.
                </p>
                <p className="text-xs text-muted mt-3">
                  Jalankan analisis lagi setelah riwayat berubah.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

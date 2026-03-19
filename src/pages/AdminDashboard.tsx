import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Search, Filter, Calendar, CheckCircle2, Clock, ChevronRight, Plus, Edit, Trash2, X, Copy, ExternalLink, Video, Download } from 'lucide-react';

interface Interview {
  id: number;
  name: string;
  email: string;
  scheduled_at: string;
  topic: string;
  status: string;
}

export default function AdminDashboard() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [windowSettings, setWindowSettings] = useState({ 
    window_start: '', 
    window_end: '', 
    meet_link: '',
    google_connected: false 
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const navigate = useNavigate();

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    scheduled_at: '',
    topic: '',
    status: 'Entrevista Marcada'
  });

  const fetchInterviews = () => {
    const token = localStorage.getItem('adminToken');
    fetch('/api/interviews', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unauthorized');
        return res.json();
      })
      .then((data) => {
        setInterviews(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        localStorage.removeItem('adminToken');
        navigate('/login');
      });
  };

  const fetchSettings = () => {
    fetch('/api/settings/window')
      .then((res) => res.json())
      .then((data) => {
        setWindowSettings({
          window_start: data.window_start || '',
          window_end: data.window_end || '',
          meet_link: data.meet_link || '',
          google_connected: data.google_connected || false
        });
      })
      .catch((err) => console.error('Error fetching settings:', err));
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'GOOGLE_AUTH_SUCCESS') {
        fetchSettings();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/login');
      return;
    }
    fetchInterviews();
    fetchSettings();
  }, [navigate]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Entrevista Marcada':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
            <Clock className="w-3 h-3 mr-1" />
            Marcada
          </span>
        );
      case 'Analisada':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Analisada
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-800">
            {status}
          </span>
        );
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setFormData({ name: '', email: '', scheduled_at: '', topic: '', status: 'Entrevista Marcada' });
    setIsModalOpen(true);
  };

  const openEditModal = (interview: Interview) => {
    setEditingId(interview.id);
    setFormData({
      name: interview.name,
      email: interview.email,
      scheduled_at: interview.scheduled_at,
      topic: interview.topic || '',
      status: interview.status
    });
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    console.log('handleDelete called for ID:', deleteConfirmId);
    if (deleteConfirmId === null) return;
    const token = localStorage.getItem('adminToken');
    try {
      const res = await fetch(`/api/interviews/${deleteConfirmId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      console.log('Delete response status:', res.status);
      if (res.ok) {
        fetchInterviews();
        setDeleteConfirmId(null);
      } else {
        const errorData = await res.json();
        console.error('Delete error data:', errorData);
        alert(`Erro ao excluir entrevista: ${errorData.error || 'Erro desconhecido'}`);
      }
    } catch (err) {
      console.error('Delete fetch error:', err);
      alert('Erro ao excluir entrevista.');
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('adminToken');
    const method = editingId ? 'PUT' : 'POST';
    const url = editingId ? `/api/interviews/${editingId}` : '/api/interviews';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchInterviews();
      } else {
        alert('Erro ao salvar entrevista.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar entrevista.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const token = localStorage.getItem('adminToken');
    try {
      const res = await fetch('/api/settings/window', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(windowSettings)
      });
      if (res.ok) {
        alert('Janela de agendamento atualizada!');
      } else {
        alert('Erro ao atualizar janela.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao atualizar janela.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConnectGoogle = async () => {
    const token = localStorage.getItem('adminToken');
    try {
      const res = await fetch('/api/auth/google/url', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const { url } = await res.json();
      window.open(url, 'google_auth', 'width=600,height=700');
    } catch (err) {
      console.error('Error getting Google auth URL:', err);
    }
  };

  const handleCopyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    alert('Link copiado para a área de transferência!');
  };

  const handleExportCSV = () => {
    if (interviews.length === 0) return;

    const headers = ['ID', 'Nome', 'Email', 'Data Agendada', 'Tópico', 'Estado'];
    const csvRows = [
      headers.join(','),
      ...interviews.map(i => [
        i.id,
        `"${i.name.replace(/"/g, '""')}"`,
        `"${i.email.replace(/"/g, '""')}"`,
        format(new Date(i.scheduled_at), 'yyyy-MM-dd HH:mm'),
        `"${(i.topic || '').replace(/"/g, '""')}"`,
        `"${i.status.replace(/"/g, '""')}"`
      ].join(','))
    ];

    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `entrevistas_phd4moz_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleStatus = async (interview: Interview) => {
    const newStatus = (interview.status === 'Concluída' || interview.status === 'Analisada') 
      ? 'Entrevista Marcada' 
      : 'Concluída';
    const token = localStorage.getItem('adminToken');
    try {
      const res = await fetch(`/api/interviews/${interview.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ ...interview, status: newStatus })
      });
      if (res.ok) {
        fetchInterviews();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">A carregar dashboard...</div>;
  }

  const filteredInterviews = interviews
    .filter(interview => {
      const matchesSearch = interview.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            interview.email.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'Todos' || interview.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const isDoneA = a.status === 'Concluída' || a.status === 'Analisada' || a.status === 'Cancelada';
      const isDoneB = b.status === 'Concluída' || b.status === 'Analisada' || b.status === 'Cancelada';
      
      if (isDoneA && !isDoneB) return 1;
      if (!isDoneA && isDoneB) return -1;
      
      return new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
    });

  return (
    <div className="space-y-6 relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Dashboard de Entrevistas</h1>
          <p className="text-sm text-stone-500 mt-1">Acompanhamento dos estudantes CORE do programa PhD4Moz.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center px-4 py-2 border border-stone-300 rounded-xl shadow-sm text-sm font-medium text-stone-700 bg-white hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
          >
            <Download className="w-4 h-4 mr-2" />
            Exportar CSV
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nova Entrevista
          </button>
        </div>
      </div>

      <div className="bg-white shadow-sm rounded-2xl border border-stone-200 p-6">
        <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center">
          <Calendar className="w-5 h-5 mr-2 text-emerald-600" />
          Configurações Gerais
        </h2>
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-stone-700 mb-1">Data de Início</label>
              <input
                type="date"
                required
                value={windowSettings.window_start}
                onChange={(e) => setWindowSettings({ ...windowSettings, window_start: e.target.value })}
                className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-stone-700 mb-1">Data de Fim</label>
              <input
                type="date"
                required
                value={windowSettings.window_end}
                onChange={(e) => setWindowSettings({ ...windowSettings, window_end: e.target.value })}
                className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm"
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-stone-700 mb-1">Link do Google Meet</label>
              <input
                type="url"
                required
                value={windowSettings.meet_link}
                onChange={(e) => setWindowSettings({ ...windowSettings, meet_link: e.target.value })}
                placeholder="https://meet.google.com/..."
                className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-stone-800 hover:bg-stone-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-stone-900 transition-colors disabled:opacity-50 h-[42px]"
            >
              {savingSettings ? 'A guardar...' : 'Guardar Configurações'}
            </button>
          </div>
        </form>

        <div className="mt-8 pt-8 border-t border-stone-200">
          <h4 className="text-sm font-semibold text-stone-900 mb-4">Integrações</h4>
          <div className="flex items-center justify-between p-4 bg-stone-50 rounded-2xl border border-stone-200">
            <div className="flex items-center">
              <div className="w-10 h-10 bg-white rounded-xl border border-stone-200 flex items-center justify-center mr-4">
                <Calendar className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-stone-900">Google Calendar</p>
                <p className="text-xs text-stone-500">Sincronizar entrevistas automaticamente com o seu calendário.</p>
              </div>
            </div>
            {windowSettings.google_connected ? (
              <div className="flex items-center text-emerald-600 text-sm font-medium">
                <CheckCircle2 className="w-4 h-4 mr-1" />
                Conectado
              </div>
            ) : (
              <button
                onClick={handleConnectGoogle}
                className="inline-flex items-center px-3 py-1.5 border border-stone-300 shadow-sm text-xs font-medium rounded-lg text-stone-700 bg-white hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Conectar
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white shadow-sm rounded-2xl border border-stone-200 overflow-hidden">
        <div className="p-4 border-b border-stone-200 flex flex-col sm:flex-row gap-4 justify-between items-center bg-stone-50/50">
          <div className="relative w-full sm:w-96">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-stone-400" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-stone-300 rounded-xl leading-5 bg-white placeholder-stone-500 focus:outline-none focus:placeholder-stone-400 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm transition-colors"
              placeholder="Pesquisar por nome ou email..."
            />
          </div>
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <Filter className="h-4 w-4 text-stone-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="block w-full sm:w-auto pl-3 pr-10 py-2 text-base border-stone-300 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-xl border bg-white"
            >
              <option value="Todos">Todos os Estados</option>
              <option value="Entrevista Marcada">Entrevista Marcada</option>
              <option value="Analisada">Analisada</option>
              <option value="Concluída">Concluída</option>
              <option value="Cancelada">Cancelada</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200">
            <thead className="bg-stone-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                  Estudante
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                  Data Agendada
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">
                  Estado
                </th>
                <th scope="col" className="relative px-6 py-3 text-right">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-stone-200">
              {filteredInterviews.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-stone-500">
                    Nenhuma entrevista encontrada.
                  </td>
                </tr>
              ) : (
                filteredInterviews.map((interview) => {
                  const isDone = interview.status === 'Concluída' || interview.status === 'Analisada' || interview.status === 'Cancelada';
                  return (
                    <tr key={interview.id} className={`transition-colors ${isDone ? 'bg-stone-50/50 opacity-60 grayscale-[0.5]' : 'hover:bg-stone-50'}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <button 
                            onClick={() => toggleStatus(interview)}
                            className={`mr-4 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-stone-300 hover:border-emerald-500 text-transparent'}`}
                            title={isDone ? "Marcar como pendente" : "Marcar como concluída"}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-lg ${isDone ? 'bg-stone-200 text-stone-500' : 'bg-emerald-100 text-emerald-700'}`}>
                            {interview.name.charAt(0)}
                          </div>
                          <div className="ml-4">
                            <div className={`text-sm font-medium ${isDone ? 'text-stone-500 line-through' : 'text-stone-900'}`}>{interview.name}</div>
                            <div className="text-sm text-stone-500">{interview.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`text-sm flex items-center ${isDone ? 'text-stone-400' : 'text-stone-900'}`}>
                          <Calendar className={`w-4 h-4 mr-2 ${isDone ? 'text-stone-300' : 'text-stone-400'}`} />
                          {format(new Date(interview.scheduled_at), "dd 'de' MMMM, yyyy 'às' HH:mm", { locale: ptBR })}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(interview.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                        {windowSettings.meet_link && (
                          <button
                            onClick={() => handleCopyLink(windowSettings.meet_link)}
                            className={`inline-flex items-center ${isDone ? 'text-stone-300 hover:text-stone-400' : 'text-stone-400 hover:text-stone-600'}`}
                            title="Copiar Link do Meet"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        )}
                        <Link
                          to={`/admin/interview/${interview.id}`}
                          className={`inline-flex items-center ${isDone ? 'text-stone-300 hover:text-stone-400' : 'text-emerald-600 hover:text-emerald-900'}`}
                          title="Ver Detalhes"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </Link>
                        <button
                          onClick={() => openEditModal(interview)}
                          className={`inline-flex items-center ${isDone ? 'text-stone-300 hover:text-stone-400' : 'text-blue-600 hover:text-blue-900'}`}
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(interview.id)}
                          className={`inline-flex items-center ${isDone ? 'text-stone-300 hover:text-red-400' : 'text-red-600 hover:text-red-900'}`}
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-black/50 p-4">
          <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-xl p-6">
            <h3 className="text-lg font-bold text-stone-900 mb-2">Excluir Entrevista</h3>
            <p className="text-stone-600 mb-6">Tem certeza que deseja excluir esta entrevista? Esta ação não pode ser desfeita.</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-black/50 p-4">
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl">
            <div className="flex items-center justify-between p-4 border-b border-stone-200">
              <h3 className="text-lg font-semibold text-stone-900">
                {editingId ? 'Editar Entrevista' : 'Nova Entrevista'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-stone-400 hover:text-stone-500 bg-transparent rounded-lg p-1.5 ml-auto inline-flex items-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <form onSubmit={handleSubmitForm} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1">Nome Completo</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1">Data e Hora</label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.scheduled_at}
                    onChange={(e) => setFormData({ ...formData, scheduled_at: e.target.value })}
                    className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm"
                  />
                </div>
                {editingId && (
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Estado</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 px-3 py-2 border sm:text-sm bg-white"
                    >
                      <option value="Entrevista Marcada">Entrevista Marcada</option>
                      <option value="Analisada">Analisada</option>
                      <option value="Cancelada">Cancelada</option>
                      <option value="Concluída">Concluída</option>
                    </select>
                  </div>
                )}
                <div className="pt-4 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-xl hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
                  >
                    Salvar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

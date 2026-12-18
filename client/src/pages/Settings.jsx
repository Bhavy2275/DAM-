import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Building, Landmark, FileText, Users, Plus, Trash2, Save, X, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { fadeUp, staggerContainer, modalOverlay, modalContent } from '../lib/animations';
import { useAuth } from '../hooks/useAuth';

const TABS = [
    { key: 'dam', label: 'DAM Company', icon: Building },
    { key: 'light', label: 'Light Company', icon: Building },
    { key: 'users', label: 'User Management', icon: Users },
];

const COMPANY_FIELDS = {
    dam: {
        title: 'DAM Company Settings',
        company: [
            { key: 'companyName', label: 'Company Name' }, { key: 'gstNumber', label: 'GST Number' },
            { key: 'address', label: 'Address' }, { key: 'phone', label: 'Phone' },
            { key: 'email', label: 'Email' }, { key: 'website', label: 'Website' },
        ],
        bank: [
            { key: 'accountName', label: 'Account Name' }, { key: 'bankName', label: 'Bank Name' },
            { key: 'accountNumber', label: 'Account Number' }, { key: 'ifscCode', label: 'IFSC Code' },
            { key: 'bankAddress', label: 'Bank Address' },
        ],
        terms: 'defaultTerms',
    },
    light: {
        title: 'Light Company Settings',
        company: [
            { key: 'lightCompanyName', label: 'Company Name' }, { key: 'lightGstNumber', label: 'GST Number' },
            { key: 'lightAddress', label: 'Address' }, { key: 'lightPhone', label: 'Phone' },
            { key: 'lightEmail', label: 'Email' }, { key: 'lightWebsite', label: 'Website' },
        ],
        bank: [
            { key: 'lightAccountName', label: 'Account Name' }, { key: 'lightBankName', label: 'Bank Name' },
            { key: 'lightAccountNumber', label: 'Account Number' }, { key: 'lightIfscCode', label: 'IFSC Code' },
            { key: 'lightBankAddress', label: 'Bank Address' },
        ],
        terms: 'lightDefaultTerms',
    },
};

export default function Settings() {
    const { user } = useAuth();
    const filteredTabs = TABS.filter(tab => tab.key !== 'users' || user?.role === 'ADMIN');
    const [activeTab, setActiveTab] = useState('dam');
    const [settings, setSettings] = useState(null);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [inviteForm, setInviteForm] = useState({ name: '', email: '', password: '', role: 'STAFF' });

    useEffect(() => { loadSettings(); loadUsers(); }, []);

    const loadSettings = async () => {
        try { const { data } = await api.get('/settings'); setSettings(data); }
        catch (e) { }
        finally { setLoading(false); }
    };

    const loadUsers = async () => { try { const { data } = await api.get('/users'); setUsers(data); } catch (e) { } };

    const handleSave = async () => {
        try {
            const { data } = await api.put('/settings', settings);
            const fieldsToConfirm = profile
                ? [...profile.company, ...profile.bank].map(field => field.key).concat(profile.terms)
                : [];
            if (activeTab === 'dam') fieldsToConfirm.push('defaultGst');
            const notPersisted = fieldsToConfirm.some(key => data?.[key] !== settings[key]);
            if (notPersisted) {
                toast.error('The server did not save all fields. Redeploy the latest backend, then save again.');
                return;
            }
            setSettings(data);
            toast.success('Settings saved');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save settings. Check the database schema and try again.');
        }
    };

    const handleInvite = async () => {
        if (!inviteForm.name?.trim()) { toast.error('Name is required'); return; }
        if (!inviteForm.email?.trim()) { toast.error('Email is required'); return; }
        if (!inviteForm.password || inviteForm.password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
        try { await api.post('/users/invite', inviteForm); toast.success('User created'); setShowInviteModal(false); setInviteForm({ name: '', email: '', password: '', role: 'STAFF' }); loadUsers(); }
        catch (err) { toast.error(err.response?.data?.error || 'Failed to create user'); }
    };

    const handleDeleteUser = async (uid) => {
        if (!confirm('Delete user?')) return;
        try { await api.delete(`/users/${uid}`); toast.success('User deleted'); loadUsers(); }
        catch (err) { toast.error('Failed to delete'); }
    };

    const handleRoleChange = async (uid, role) => {
        try { await api.put(`/users/${uid}/role`, { role }); toast.success('Role updated'); loadUsers(); }
        catch (err) { toast.error('Failed to update'); }
    };

    const handleDownloadBackup = async () => {
        try {
            const response = await api.get('/settings/backup', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            try {
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', `DAM-backup-${new Date().toISOString().split('T')[0]}.json`);
                document.body.appendChild(link);
                link.click();
                link.parentNode.removeChild(link);
            } finally {
                window.URL.revokeObjectURL(url);
            }
            toast.success('Backup downloaded');
        } catch (err) {
            toast.error('Failed to download backup');
        }
    };

    const profile = COMPANY_FIELDS[activeTab];

    if (loading) return <div style={{ padding: 32 }}><div className="skeleton" style={{ height: 400 }} /></div>;

    return (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="dam-page" style={{ padding: 32, maxWidth: 1200, margin: '0 auto' }}>
            <motion.div variants={fadeUp} style={{ marginBottom: 32 }}>
                <h1 className="font-display heading-underline" style={{ fontSize: '2.4rem', fontWeight: 700 }}>Settings</h1>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: 14, marginTop: 12 }}>Configure your workspace</p>
            </motion.div>

            <div className="dam-settings-grid" style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 24 }}>
                {/* Tab Nav */}
                <motion.div variants={fadeUp} className="space-y-1 dam-settings-nav">
                    {filteredTabs.map(tab => (
                        <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                            className="flex items-center gap-2 w-full"
                            style={{
                                padding: '10px 14px', borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer',
                                background: activeTab === tab.key ? 'var(--color-accent-glow)' : 'transparent',
                                color: activeTab === tab.key ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                                borderLeft: activeTab === tab.key ? '3px solid var(--color-accent)' : '3px solid transparent',
                                fontSize: 13, fontWeight: 500, textAlign: 'left', transition: 'all 0.2s',
                                boxShadow: activeTab === tab.key ? 'inset 0 0 30px var(--color-accent-glow)' : 'none'
                            }}>
                            <tab.icon size={16} /> {tab.label}
                        </button>
                    ))}

                    {user?.role === 'ADMIN' && (
                        <button onClick={handleDownloadBackup}
                            className="flex items-center gap-2 w-full"
                            style={{
                                marginTop: 24, padding: '10px 14px', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--color-border)',
                                cursor: 'pointer', background: 'transparent', color: 'var(--color-text-secondary)',
                                fontSize: 13, fontWeight: 500, textAlign: 'left', transition: 'all 0.2s',
                            }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-accent)'; e.currentTarget.style.color = 'var(--color-accent)'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}>
                            <Download size={16} /> Download Backup
                        </button>
                    )}
                </motion.div>

                {/* Content */}
                <AnimatePresence mode="wait">
                    <motion.div key={activeTab} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>

                        {activeTab === 'company' && settings && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Company Information</h3>
                                <div className="dam-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                    {[
                                        { key: 'companyName', label: 'Company Name' },
                                        { key: 'gstNumber', label: 'GST Number' },
                                        { key: 'address', label: 'Address' },
                                        { key: 'phone', label: 'Phone' },
                                        { key: 'email', label: 'Email' },
                                        { key: 'website', label: 'Website' },
                                    ].map(f => (
                                        <div key={f.key}>
                                            <label htmlFor={`settings-${f.key}`} className="label">{f.label}</label>
                                            <input id={`settings-${f.key}`} name={f.key} type="text" value={settings[f.key] || ''} onChange={e => setSettings({ ...settings, [f.key]: e.target.value })} className="input-dark" />
                                        </div>
                                    ))}
                                </div>
                                {user?.role === 'ADMIN' ? (
                                    <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button>
                                ) : (
                                    <div style={{ marginTop: 24, padding: '10px 14px', borderRadius: 'var(--radius-sm)', background: 'rgba(245,166,35,0.05)', border: '1px solid rgba(245,166,35,0.1)', color: 'var(--color-accent)', fontSize: 13, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <X size={14} /> Admin access required to change
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'lightCompany' && settings && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Light Company Information</h3>
                                <div className="dam-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                    {[
                                        { key: 'lightCompanyName', label: 'Company Name' },
                                        { key: 'lightGstNumber', label: 'GST Number' },
                                        { key: 'lightAddress', label: 'Address' },
                                        { key: 'lightPhone', label: 'Phone' },
                                        { key: 'lightEmail', label: 'Email' },
                                        { key: 'lightWebsite', label: 'Website' },
                                    ].map(f => (
                                        <div key={f.key}>
                                            <label htmlFor={`settings-${f.key}`} className="label">{f.label}</label>
                                            <input id={`settings-${f.key}`} name={f.key} type="text" value={settings[f.key] || ''} onChange={e => setSettings({ ...settings, [f.key]: e.target.value })} className="input-dark" />
                                        </div>
                                    ))}
                                </div>
                                {user?.role === 'ADMIN' ? <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button> : <div style={{ marginTop: 24, color: 'var(--color-accent)', fontSize: 13 }}><X size={14} /> Admin access required to change</div>}
                            </div>
                        )}

                        {activeTab === 'bank' && settings && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Bank Details</h3>
                                <div className="dam-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                    {[
                                        { key: 'accountName', label: 'Account Name' },
                                        { key: 'bankName', label: 'Bank Name' },
                                        { key: 'accountNumber', label: 'Account Number' },
                                        { key: 'ifscCode', label: 'IFSC Code' },
                                        { key: 'bankAddress', label: 'Bank Address' },
                                    ].map(f => (
                                        <div key={f.key}>
                                            <label htmlFor={`settings-${f.key}`} className="label">{f.label}</label>
                                            <input id={`settings-${f.key}`} name={f.key} type="text" value={settings[f.key] || ''} onChange={e => setSettings({ ...settings, [f.key]: e.target.value })} className="input-dark" />
                                        </div>
                                    ))}
                                </div>
                                {user?.role === 'ADMIN' ? (
                                    <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button>
                                ) : (
                                    <div style={{ marginTop: 24, padding: '10px 14px', borderRadius: 'var(--radius-sm)', background: 'rgba(245,166,35,0.05)', border: '1px solid rgba(245,166,35,0.1)', color: 'var(--color-accent)', fontSize: 13, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <X size={14} /> Admin access required to change
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'lightBank' && settings && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Light Bank Details</h3>
                                <div className="dam-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                    {[
                                        { key: 'lightAccountName', label: 'Account Name' },
                                        { key: 'lightBankName', label: 'Bank Name' },
                                        { key: 'lightAccountNumber', label: 'Account Number' },
                                        { key: 'lightIfscCode', label: 'IFSC Code' },
                                        { key: 'lightBankAddress', label: 'Bank Address' },
                                    ].map(f => (
                                        <div key={f.key}>
                                            <label htmlFor={`settings-${f.key}`} className="label">{f.label}</label>
                                            <input id={`settings-${f.key}`} name={f.key} type="text" value={settings[f.key] || ''} onChange={e => setSettings({ ...settings, [f.key]: e.target.value })} className="input-dark" />
                                        </div>
                                    ))}
                                </div>
                                {user?.role === 'ADMIN' ? <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button> : <div style={{ marginTop: 24, color: 'var(--color-accent)', fontSize: 13 }}><X size={14} /> Admin access required to change</div>}
                            </div>
                        )}

                        {activeTab === 'terms' && settings && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Default Terms & Conditions</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label htmlFor="settings-defaultGst" className="label">Default GST Rate (%)</label>
                                        <input id="settings-defaultGst" name="defaultGst" type="number" value={settings.defaultGst || ''} onChange={e => setSettings({ ...settings, defaultGst: parseFloat(e.target.value) || 0 })} className="input-dark" style={{ width: 120 }} />
                                    </div>
                                    <div>
                                        <label htmlFor="settings-defaultTerms" className="label">Default Terms</label>
                                        <textarea id="settings-defaultTerms" name="defaultTerms" value={settings.defaultTerms || ''} onChange={e => setSettings({ ...settings, defaultTerms: e.target.value })} className="input-dark" style={{ height: 260, resize: 'none' }} />
                                    </div>
                                </div>
                                {user?.role === 'ADMIN' ? (
                                    <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button>
                                ) : (
                                    <div style={{ marginTop: 24, padding: '10px 14px', borderRadius: 'var(--radius-sm)', background: 'rgba(245,166,35,0.05)', border: '1px solid rgba(245,166,35,0.1)', color: 'var(--color-accent)', fontSize: 13, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <X size={14} /> Admin access required to change
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'lightTerms' && settings && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>Light Default Terms &amp; Conditions</h3>
                                <div>
                                    <label htmlFor="settings-lightDefaultTerms" className="label">Default Terms</label>
                                    <textarea id="settings-lightDefaultTerms" name="lightDefaultTerms" value={settings.lightDefaultTerms || ''} onChange={e => setSettings({ ...settings, lightDefaultTerms: e.target.value })} className="input-dark" style={{ height: 260, resize: 'vertical' }} />
                                </div>
                                {user?.role === 'ADMIN' ? <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button> : <div style={{ marginTop: 24, color: 'var(--color-accent)', fontSize: 13 }}><X size={14} /> Admin access required to change</div>}
                            </div>
                        )}

                        {(activeTab === 'dam' || activeTab === 'light') && settings && profile && (
                            <div className="card-surface" style={{ padding: 32, cursor: 'default' }}>
                                <h3 className="font-display" style={{ fontSize: 20, fontWeight: 600, marginBottom: 24 }}>{profile.title}</h3>

                                <h4 className="font-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Company Information</h4>
                                <div className="dam-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 28 }}>
                                    {profile.company.map(field => (
                                        <div key={field.key}>
                                            <label htmlFor={`settings-${field.key}`} className="label">{field.label}</label>
                                            <input id={`settings-${field.key}`} name={field.key} type="text" value={settings[field.key] || ''} onChange={e => setSettings({ ...settings, [field.key]: e.target.value })} className="input-dark" />
                                        </div>
                                    ))}
                                </div>

                                <h4 className="font-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Bank Details</h4>
                                <div className="dam-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 28 }}>
                                    {profile.bank.map(field => (
                                        <div key={field.key}>
                                            <label htmlFor={`settings-${field.key}`} className="label">{field.label}</label>
                                            <input id={`settings-${field.key}`} name={field.key} type="text" value={settings[field.key] || ''} onChange={e => setSettings({ ...settings, [field.key]: e.target.value })} className="input-dark" />
                                        </div>
                                    ))}
                                </div>

                                <h4 className="font-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Terms &amp; Conditions</h4>
                                {activeTab === 'dam' && (
                                    <div style={{ marginBottom: 16 }}>
                                        <label htmlFor="settings-defaultGst" className="label">Default GST Rate (%)</label>
                                        <input id="settings-defaultGst" name="defaultGst" type="number" value={settings.defaultGst ?? ''} onChange={e => setSettings({ ...settings, defaultGst: parseFloat(e.target.value) || 0 })} className="input-dark" style={{ width: 140 }} />
                                    </div>
                                )}
                                <label htmlFor={`settings-${profile.terms}`} className="label">Default Terms</label>
                                <textarea id={`settings-${profile.terms}`} name={profile.terms} value={settings[profile.terms] || ''} onChange={e => setSettings({ ...settings, [profile.terms]: e.target.value })} className="input-dark" style={{ height: 220, resize: 'vertical' }} />

                                {user?.role === 'ADMIN' ? (
                                    <button onClick={handleSave} className="btn-primary" style={{ marginTop: 24 }}><Save size={16} /> Save Changes</button>
                                ) : (
                                    <div style={{ marginTop: 24, padding: '10px 14px', borderRadius: 'var(--radius-sm)', background: 'rgba(245,166,35,0.05)', border: '1px solid rgba(245,166,35,0.1)', color: 'var(--color-accent)', fontSize: 13, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <X size={14} /> Admin access required to change
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'users' && (
                            <div className="card-surface" style={{ overflow: 'hidden', cursor: 'default' }}>
                                <div className="flex items-center justify-between" style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
                                    <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600 }}>Team Members</h3>
                                    <button onClick={() => setShowInviteModal(true)} className="btn-primary" style={{ padding: '8px 16px', fontSize: 12 }}><Plus size={14} /> Invite</button>
                                </div>
                                <table className="dark-table dam-data-table">
                                    <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead>
                                    <tbody>
                                        {users.map(u => (
                                            <tr key={u.id}>
                                                <td style={{ fontWeight: 600 }}>{u.name}</td>
                                                <td style={{ color: 'var(--color-text-secondary)' }}>{u.email}</td>
                                                <td>
                                                    <select value={u.role} onChange={e => handleRoleChange(u.id, e.target.value)} disabled={u.id === user?.id}
                                                        className="input-dark" style={{ padding: '4px 8px', fontSize: 12, width: 100 }}>
                                                        <option value="ADMIN">Admin</option>
                                                        <option value="STAFF">Staff</option>
                                                    </select>
                                                </td>
                                                <td>
                                                    {user?.role === 'ADMIN' && u.id !== user?.id && (
                                                        <button onClick={() => handleDeleteUser(u.id)} style={{ padding: 6, borderRadius: 6, background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', transition: 'all 0.15s' }}
                                                            onMouseEnter={e => { e.currentTarget.style.color = 'var(--color-danger)'; e.currentTarget.style.transform = 'scale(1.15)'; }}
                                                            onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.transform = 'scale(1)'; }}>
                                                            <Trash2 size={16} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Invite Modal */}
            <AnimatePresence>
                {showInviteModal && (
                    <motion.div variants={modalOverlay} initial="hidden" animate="visible" exit="exit"
                        onClick={() => setShowInviteModal(false)}
                        className="dam-modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(7,12,24,0.85)', backdropFilter: 'blur(8px)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                        <motion.div variants={modalContent} initial="hidden" animate="visible" exit="exit" onClick={e => e.stopPropagation()}
                            className="dam-modal-panel" style={{ background: 'var(--color-elevated)', border: '1px solid var(--color-border)', borderTop: '2px solid var(--color-accent)', borderRadius: 'var(--radius-lg)', padding: 32, width: '100%', maxWidth: 420, boxShadow: '0 20px 80px rgba(0,0,0,0.5)' }}>
                            <div className="flex items-center justify-between" style={{ marginBottom: 24 }}>
                                <h3 className="font-display" style={{ fontSize: 20, fontWeight: 600 }}>Invite User</h3>
                                <button onClick={() => setShowInviteModal(false)} style={{ padding: 6, background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}><X size={18} /></button>
                            </div>
                            <div className="space-y-3">
                                <div><label htmlFor="invite-name" className="label">Name</label><input id="invite-name" name="name" type="text" value={inviteForm.name} onChange={e => setInviteForm({ ...inviteForm, name: e.target.value })} className="input-dark" autoComplete="off" /></div>
                                <div><label htmlFor="invite-email" className="label">Email</label><input id="invite-email" name="email" type="email" value={inviteForm.email} onChange={e => setInviteForm({ ...inviteForm, email: e.target.value })} className="input-dark" autoComplete="off" /></div>
                                <div><label htmlFor="invite-password" className="label">Password</label><input id="invite-password" name="password" type="password" value={inviteForm.password} onChange={e => setInviteForm({ ...inviteForm, password: e.target.value })} className="input-dark" autoComplete="new-password" /></div>
                                <div><label htmlFor="invite-role" className="label">Role</label><select id="invite-role" name="role" value={inviteForm.role} onChange={e => setInviteForm({ ...inviteForm, role: e.target.value })} className="input-dark"><option value="ADMIN">Admin</option><option value="STAFF">Staff</option></select></div>
                            </div>
                            <div className="flex gap-3" style={{ marginTop: 24 }}>
                                <button onClick={() => setShowInviteModal(false)} className="btn-ghost" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
                                <button onClick={handleInvite} className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>Send Invite</button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

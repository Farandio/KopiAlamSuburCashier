import React, { useState, useEffect } from 'react';
import productService from '../services/productService';
import categoryService from '../services/categoryService';
import { 
  Plus, 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  Package,
  X,
  Loader2,
  Image as ImageIcon,
  Tag
} from 'lucide-react';

const InventoryPage = () => {
  // Helper: extract clean name from possible JSON-stringified category
  const catDisplayName = (name) => {
    if (!name) return '';
    if (typeof name === 'string' && name.startsWith('{')) {
      try { return JSON.parse(name).name || name; } catch(e) { return name; }
    }
    return name;
  };

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  
  // Form State
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    category: '',
    stock: '',
    is_active: true,
    image_url: ''
  });

  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pData, cData] = await Promise.all([
        productService.getProducts(),
        categoryService.getCategories()
      ]);
      setProducts(pData);
      setCategories(cData);
      if (cData.length > 0 && !formData.category) {
        setFormData(prev => ({ ...prev, category: cData[0].name }));
      }
    } catch (err) {
      console.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({ ...product });
    } else {
      setEditingProduct(null);
      setFormData({ 
        name: '', 
        price: '', 
        category: categories.length > 0 ? categories[0].name : '', 
        stock: '', 
        is_active: true,
        image_url: ''
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await productService.updateProduct(editingProduct.id, formData);
      } else {
        await productService.addProduct(formData);
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error saving product');
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName) return;
    try {
      await categoryService.addCategory({ name: newCategoryName });
      setNewCategoryName('');
      setShowCategoryModal(false);
      fetchData();
    } catch (err) {
      alert('Gagal menambah kategori');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Hapus produk ini?')) {
      try {
        await productService.deleteProduct(id);
        fetchData();
      } catch (err) {
        alert('Error deleting product');
      }
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="text-theme-secondary">Kelola menu dan stok barang Anda</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => setShowCategoryModal(true)}
            className="premium-button btn-ghost"
          >
            <Tag size={20} />
            Kelola Kategori
          </button>
          <button 
            onClick={() => handleOpenModal()}
            className="premium-button btn-primary"
          >
            <Plus size={20} />
            Tambah Produk
          </button>
        </div>
      </div>

      {/* Tools */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-theme-secondary" size={20} />
          <input 
            type="text" 
            placeholder="Cari produk..."
            className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-primary transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="p-20 flex flex-col items-center justify-center gap-4 text-theme-secondary">
            <Loader2 className="animate-spin" size={40} />
            <p>Memuat data produk...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-theme-surface-soft border-b border-theme-border-soft">
                  <th className="px-8 py-6 font-bold text-theme-muted">Produk</th>
                  <th className="px-8 py-6 font-bold text-theme-muted">Kategori</th>
                  <th className="px-8 py-6 font-bold text-theme-muted">Harga</th>
                  <th className="px-8 py-6 font-bold text-theme-muted">Stok</th>
                  <th className="px-8 py-6 font-bold text-theme-muted">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                            {p.image_url ? (
                                <img src={p.image_url} alt={p.name} className="w-12 h-12 rounded-xl object-cover" />
                            ) : (
                                <div className="w-12 h-12 bg-theme-surface-soft rounded-xl flex items-center justify-center text-theme-secondary">
                                    <ImageIcon size={20} />
                                </div>
                            )}
                            <span className="font-bold">{p.name}</span>
                        </div>
                    </td>
                    <td className="px-8 py-6 text-theme-muted">{catDisplayName(p.category)}</td>
                    <td className="px-8 py-6 font-bold">Rp {Number(p.price).toLocaleString()}</td>
                    <td className="px-8 py-6">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${p.stock < 10 ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>
                        {p.stock} Tersedia
                      </span>
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleOpenModal(p)}
                          className="p-2 hover:bg-theme-surface-strong rounded-lg text-theme-muted hover:text-white transition-all"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button 
                          onClick={() => handleDelete(p.id)}
                          className="p-2 hover:bg-red-500/10 rounded-lg text-theme-muted hover:text-red-500 transition-all"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md">
          <div className="glass-card w-full max-w-lg p-8 animate-in zoom-in duration-300">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl font-bold">{editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}</h2>
              <button onClick={() => setShowModal(false)} className="text-theme-secondary hover:text-white">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 gap-6">
                <div>
                  <label className="block text-sm font-medium text-theme-muted mb-2">Nama Produk</label>
                  <input 
                    type="text" 
                    required
                    className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-theme-muted mb-2">Harga (Rp)</label>
                    <input 
                      type="number" 
                      required
                      className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary"
                      value={formData.price}
                      onChange={(e) => setFormData({...formData, price: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-theme-muted mb-2">Stok Awal</label>
                    <input 
                      type="number" 
                      required
                      className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary"
                      value={formData.stock}
                      onChange={(e) => setFormData({...formData, stock: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-theme-muted mb-2">Kategori</label>
                  <select 
                    className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary"
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                  >
                    {categories.map(cat => (
                        <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                    {categories.length === 0 && <option value="">Belum ada kategori</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-theme-muted mb-2">URL Gambar (Opsional)</label>
                  <input 
                    type="text" 
                    placeholder="https://example.com/image.jpg"
                    className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary"
                    value={formData.image_url}
                    onChange={(e) => setFormData({...formData, image_url: e.target.value})}
                  />
                </div>
              </div>

              <div className="pt-4 flex gap-4">
                <button type="submit" className="flex-1 premium-button btn-primary">Simpan Produk</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md">
            <div className="glass-card w-full max-w-md p-8 animate-in zoom-in duration-300">
                <div className="flex items-center justify-between mb-8">
                    <h2 className="text-2xl font-bold">Kelola Kategori</h2>
                    <button onClick={() => setShowCategoryModal(false)} className="text-theme-secondary hover:text-white">
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleAddCategory} className="mb-8">
                    <label className="block text-sm font-medium text-theme-muted mb-2">Tambah Kategori Baru</label>
                    <div className="flex gap-2">
                        <input 
                            type="text" 
                            className="flex-1 bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            placeholder="Misal: Snack"
                        />
                        <button type="submit" className="p-3 bg-primary rounded-xl text-white">
                            <Plus size={20} />
                        </button>
                    </div>
                </form>

                <div className="space-y-2">
                    <p className="text-sm font-medium text-theme-muted mb-4">Daftar Kategori:</p>
                    {categories.map(cat => (
                        <div key={cat.id} className="flex items-center justify-between p-4 bg-theme-surface-soft rounded-xl">
                            <span>{catDisplayName(cat.name)}</span>
                            <button 
                                onClick={async () => {
                                    if(confirm('Hapus kategori?')) {
                                        await categoryService.deleteCategory(cat.id);
                                        fetchData();
                                    }
                                }}
                                className="text-red-500/50 hover:text-red-500"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default InventoryPage;


import React, { useState, useEffect, useRef } from 'react';
import { Stock, Group } from './types';
import { searchStocks, getStockQuotes } from './services/eastMoneyService';
import { searchCrypto, getCryptoQuotes } from './services/binanceService';
import StockChart from './components/StockChart';
import { useStorage } from './hooks/useStorage';
import { Search, Plus, Trash2, Sun, Moon, Sparkles, Pin, GripVertical, Check, X, Settings, Bitcoin, TrendingUp } from 'lucide-react';

// Default initial stocks
const DEFAULT_STOCKS: Stock[] = [
  { code: '000001', name: '上证指数', secid: '1.000001', type: 'stock' },
  { code: 'BTCUSDT', name: 'Bitcoin', secid: 'BTCUSDT', type: 'crypto' },
  { code: '300059', name: '东方财富', secid: '0.300059', type: 'stock' }
];

// Helper to format large numbers
const formatAmount = (amount?: number, type: 'stock' | 'crypto' = 'stock') => {
  if (!amount) return '--';

  if (type === 'crypto') {
    // Crypto volume in USDT
    if (amount > 1000000000) return (amount / 1000000000).toFixed(2) + 'B';
    if (amount > 1000000) return (amount / 1000000).toFixed(2) + 'M';
    if (amount > 1000) return (amount / 1000).toFixed(2) + 'K';
    return amount.toFixed(0);
  } else {
    // Stock volume in Yuan
    if (amount > 100000000) return (amount / 100000000).toFixed(2) + '亿';
    if (amount > 10000) return (amount / 10000).toFixed(2) + '万';
    return amount.toFixed(0);
  }
};

const App: React.FC = () => {
  // --- State: Groups & Stocks ---
  const [groups, setGroups, groupsLoaded] = useStorage<Group[]>('stock_groups', [{
    id: 'default',
    name: '自选股',
    stocks: DEFAULT_STOCKS
  }]);

  const [activeGroupId, setActiveGroupId] = useState<string>('default');

  // Ensure activeGroupId is valid after groups load
  useEffect(() => {
    if (groupsLoaded && groups.length > 0) {
      if (!groups.find(g => g.id === activeGroupId)) {
        setActiveGroupId(groups[0].id);
      }
    }
  }, [groups, groupsLoaded, activeGroupId]);

  // Group Adding/Managing State
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [isManagingGroups, setIsManagingGroups] = useState(false);

  // --- State: UI & Search ---
  // Theme: default to true (dark) if not set.
  // Note: useStorage returns the value directly.
  // We need to handle the 'dark' string vs boolean if migrating, but for new ext, let's stick to boolean or string.
  // Demo used 'dark' | 'light' string in localStorage, but boolean in state.
  // Let's simplify to boolean for storage too, or keep compat.
  // Demo: localStorage.setItem('theme', isDark ? 'dark' : 'light');
  // Let's use a wrapper or just store boolean.
  const [isDarkStored, setIsDarkStored] = useStorage<boolean>('is_dark_theme', true);
  const isDark = isDarkStored;
  const setIsDark = setIsDarkStored;

  const [view, setView] = useState<'list' | 'chart'>('list');
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);

  // Search Mode: 'stock' or 'crypto'
  const [searchMode, setSearchMode] = useState<'stock' | 'crypto'>('stock');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Stock[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Drag & Drop State (Stocks)
  const [draggedStockIdx, setDraggedStockIdx] = useState<number | null>(null);

  // Drag & Drop State (Groups)
  const [draggedGroupIdx, setDraggedGroupIdx] = useState<number | null>(null);

  // --- Helpers ---
  const activeGroupIndex = groups.findIndex(g => g.id === activeGroupId);
  const activeGroup = groups[activeGroupIndex] || groups[0]; // Fallback

  // --- Effects ---
  // Polling Prices (Mixed Data Sources)
  useEffect(() => {
    const fetchPrices = async () => {
      if (!activeGroup || activeGroup.stocks.length === 0 || isManagingGroups) return;

      // Separate stocks by type
      const emSecids: string[] = [];
      const cryptoSymbols: string[] = [];

      activeGroup.stocks.forEach(s => {
        if (s.type === 'crypto') {
          cryptoSymbols.push(s.secid);
        } else {
          // Default to stock if type is undefined (backward compatibility)
          emSecids.push(s.secid);
        }
      });

      const promises: Promise<Partial<Stock>[]>[] = [];

      if (emSecids.length > 0) promises.push(getStockQuotes(emSecids));
      if (cryptoSymbols.length > 0) promises.push(getCryptoQuotes(cryptoSymbols));

      const results = await Promise.all(promises);
      const updates = results.flat();

      setGroups(prevGroups => {
        const newGroups = [...prevGroups];
        const gIdx = newGroups.findIndex(g => g.id === activeGroupId);
        if (gIdx === -1) return prevGroups;

        const currentStocks = newGroups[gIdx].stocks;
        const updatedStocks = currentStocks.map(s => {
          const update = updates.find(u => u.code === s.code);
          return update ? { ...s, ...update } : s;
        });

        newGroups[gIdx].stocks = updatedStocks;
        return newGroups;
      });
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 3000);
    return () => clearInterval(interval);
  }, [activeGroupId, isManagingGroups]);

  // Search Logic
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    searchTimeout.current = setTimeout(async () => {
      let results: Stock[] = [];
      if (searchMode === 'stock') {
        results = await searchStocks(searchQuery);
      } else {
        results = await searchCrypto(searchQuery);
      }
      setSearchResults(results);
      setIsSearching(false);
    }, 500);
  }, [searchQuery, searchMode]);

  // --- Actions ---

  const addStock = (stock: Stock) => {
    if (!activeGroup) return;
    if (activeGroup.stocks.some(s => s.code === stock.code)) return;

    const newGroups = [...groups];
    newGroups[activeGroupIndex].stocks = [...activeGroup.stocks, stock];
    setGroups(newGroups);
    setSearchQuery('');
    setSearchResults([]);
  };

  const removeStock = (code: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newGroups = [...groups];
    newGroups[activeGroupIndex].stocks = activeGroup.stocks.filter(s => s.code !== code);
    setGroups(newGroups);
  };

  const pinStock = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (index === 0) return;
    const newGroups = [...groups];
    const stocks = [...newGroups[activeGroupIndex].stocks];
    const [item] = stocks.splice(index, 1);
    stocks.unshift(item);
    newGroups[activeGroupIndex].stocks = stocks;
    setGroups(newGroups);
  };

  const initiateAddGroup = () => {
    setIsAddingGroup(true);
    setNewGroupName('');
  };

  const confirmAddGroup = () => {
    if (newGroupName.trim()) {
      const newGroup: Group = {
        id: Date.now().toString(),
        name: newGroupName.trim(),
        stocks: []
      };
      setGroups([...groups, newGroup]);
      setActiveGroupId(newGroup.id);
    }
    setIsAddingGroup(false);
  };

  const cancelAddGroup = () => {
    setIsAddingGroup(false);
  };

  const deleteGroup = (id: string) => {
    if (groups.length <= 1) {
      alert("Cannot delete the last group.");
      return;
    }
    if (confirm("Delete this group and all its stocks?")) {
      const newGroups = groups.filter(g => g.id !== id);
      setGroups(newGroups);
      if (activeGroupId === id) {
        setActiveGroupId(newGroups[0].id);
      }
    }
  };

  const renameGroup = (id: string, newName: string) => {
    const newGroups = groups.map(g => g.id === id ? { ...g, name: newName } : g);
    setGroups(newGroups);
  };

  const openChart = (stock: Stock) => {
    setSelectedStock(stock);
    setView('chart');
  };

  const toggleTheme = () => setIsDark(!isDark);

  // --- Stock Drag and Drop ---
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedStockIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedStockIdx === null || draggedStockIdx === dropIndex) return;

    const newGroups = [...groups];
    const stocks = [...newGroups[activeGroupIndex].stocks];
    const [draggedItem] = stocks.splice(draggedStockIdx, 1);
    stocks.splice(dropIndex, 0, draggedItem);

    newGroups[activeGroupIndex].stocks = stocks;
    setGroups(newGroups);
    setDraggedStockIdx(null);
  };

  // --- Group Drag and Drop ---
  const handleGroupDragStart = (e: React.DragEvent, index: number) => {
    setDraggedGroupIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleGroupDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleGroupDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedGroupIdx === null || draggedGroupIdx === dropIndex) return;

    const newGroups = [...groups];
    const [draggedItem] = newGroups.splice(draggedGroupIdx, 1);
    newGroups.splice(dropIndex, 0, draggedItem);

    setGroups(newGroups);
    setDraggedGroupIdx(null);
  };


  return (
    <div className={isDark ? 'dark' : ''}>
      <div className={`w-[400px] mx-auto bg-md-surfaceContainer dark:bg-md-dark-surfaceContainer text-md-onSurface dark:text-md-dark-onSurface flex flex-col shadow-2xl rounded-3xl overflow-hidden relative border border-white/20 dark:border-black/20 transition-all duration-300 ease-in-out ${view === 'chart' ? 'h-[300px]' : 'h-fit max-h-[300px]'}`}>

        {/* Background Ambient Glow */}
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-md-primary/10 to-transparent pointer-events-none z-0" />

        {view === 'chart' && selectedStock ? (
          <div className="z-10 h-full">
            <StockChart stock={selectedStock} onBack={() => setView('list')} isDark={isDark} />
          </div>
        ) : isManagingGroups ? (
          // --- Manage Groups View ---
          <div className="z-10 flex flex-col h-full bg-md-surface dark:bg-md-dark-surface animate-in fade-in duration-200">
            <div className="p-4 flex items-center justify-between border-b border-md-outline/10">
              <h2 className="font-bold text-lg">Manage Groups</h2>
              <button onClick={() => setIsManagingGroups(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-md-surfaceContainer dark:bg-md-dark-surfaceContainer">
                <Check size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {groups.map((group, idx) => (
                <div
                  key={group.id}
                  draggable
                  onDragStart={(e) => handleGroupDragStart(e, idx)}
                  onDragOver={(e) => handleGroupDragOver(e, idx)}
                  onDrop={(e) => handleGroupDrop(e, idx)}
                  className={`flex items-center gap-3 p-3 bg-md-surfaceContainer dark:bg-md-dark-surfaceContainer rounded-xl border border-transparent hover:border-md-primary/20 ${draggedGroupIdx === idx ? 'opacity-40' : ''}`}
                >
                  <div className="cursor-grab text-md-outline/50 hover:text-md-outline">
                    <GripVertical size={16} />
                  </div>
                  <input
                    className="flex-1 bg-transparent border-none outline-none font-medium text-sm"
                    value={group.name}
                    onChange={(e) => renameGroup(group.id, e.target.value)}
                    placeholder="Group Name"
                  />
                  <button
                    onClick={() => deleteGroup(group.id)}
                    className="w-8 h-8 flex items-center justify-center text-md-outline hover:text-red-500 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <div className="p-4 bg-md-surfaceContainer/50 dark:bg-md-dark-surfaceContainer/50 text-center text-xs text-md-outline">
              Drag to reorder • Edit names directly
            </div>
          </div>
        ) : (
          // --- Main List View ---
          <>
            {/* Header: Search & Theme */}
            <div className="p-4 pb-2 flex gap-3 items-center z-30 relative">
              <div className="flex-1 relative group flex gap-2">
                {/* Search Bar Container */}
                <div className="flex-1 relative">
                  <div className={`absolute inset-0 bg-md-surface dark:bg-md-dark-surface rounded-full shadow-elevation-1 transition-all duration-300 ${isSearching ? 'shadow-elevation-2' : ''}`} />
                  <div className="relative flex items-center px-3 py-2">
                    {/* Search Type Toggle - SIMPLIFIED */}
                    <button
                      onClick={() => {
                        setSearchMode(prev => prev === 'stock' ? 'crypto' : 'stock');
                        setSearchQuery('');
                        setSearchResults([]);
                      }}
                      className={`
                         mr-2 w-7 h-7 rounded-lg flex items-center justify-center transition-all shrink-0
                         ${searchMode === 'stock'
                          ? 'bg-red-100/80 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                          : 'bg-orange-100/80 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                        }
                       `}
                      title={searchMode === 'stock' ? "Switch to Crypto" : "Switch to Stocks"}
                    >
                      {searchMode === 'stock' ? <TrendingUp size={16} strokeWidth={2.5} /> : <Bitcoin size={16} strokeWidth={2.5} />}
                    </button>

                    <input
                      type="text"
                      placeholder={searchMode === 'stock' ? "Search Stocks..." : "Search Crypto..."}
                      className="w-full bg-transparent text-sm text-md-onSurface dark:text-md-dark-onSurface focus:outline-none placeholder:text-md-outline/70"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {isSearching ? (
                      <div className="animate-spin h-3 w-3 border-2 border-md-primary rounded-full border-t-transparent ml-2"></div>
                    ) : (
                      <Search className="text-md-outline dark:text-md-dark-outline" size={16} />
                    )}
                  </div>
                </div>

                {/* Search Dropdown */}
                {searchResults.length > 0 && (
                  <div className="absolute top-12 left-0 right-0 bg-md-surface dark:bg-md-dark-surface rounded-2xl shadow-elevation-3 overflow-hidden z-50 ring-1 ring-black/5 dark:ring-white/10 animate-in fade-in zoom-in-95 duration-200 origin-top">
                    <div className="max-h-48 overflow-y-auto p-1">
                      {searchResults.map(res => (
                        <button
                          key={res.code}
                          className="w-full flex justify-between items-center p-3 hover:bg-md-primary/10 dark:hover:bg-md-dark-primary/20 rounded-xl transition-colors text-left group/item"
                          onClick={() => addStock(res)}
                        >
                          <div className="flex flex-col">
                            <span className="font-semibold text-sm text-md-onSurface dark:text-md-dark-onSurface">{res.name}</span>
                            <span className="text-xs text-md-outline dark:text-md-dark-outline font-mono flex items-center gap-1">
                              {res.type === 'crypto' && <Bitcoin size={10} />}
                              {res.code}
                            </span>
                          </div>
                          <div className="w-8 h-8 rounded-full bg-md-primaryContainer dark:bg-md-dark-primaryContainer flex items-center justify-center text-md-onPrimaryContainer dark:text-md-dark-onPrimaryContainer opacity-0 group-hover/item:opacity-100 transition-all transform scale-75 group-hover/item:scale-100">
                            <Plus size={16} strokeWidth={3} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={toggleTheme}
                className="w-9 h-9 shrink-0 rounded-full bg-md-surface dark:bg-md-dark-surface shadow-elevation-1 hover:shadow-elevation-2 active:shadow-none active:scale-95 flex items-center justify-center text-md-onSurfaceVariant dark:text-md-dark-onSurfaceVariant transition-all"
              >
                {isDark ? <Sun size={18} className="text-yellow-400 fill-yellow-400/20" /> : <Moon size={18} className="text-md-primary fill-md-primary/20" />}
              </button>
            </div>

            {/* Group Tabs - Segmented Style */}
            <div className="px-4 pb-2 z-20 relative">
              <div className="flex items-center gap-2 bg-md-surfaceContainer dark:bg-md-dark-surfaceContainer p-1 rounded-full border border-transparent dark:border-white/5">
                <div className="flex-1 flex overflow-x-auto no-scrollbar items-center gap-1 mask-linear">
                  {groups.map((g, idx) => (
                    <button
                      key={g.id}
                      draggable
                      onDragStart={(e) => handleGroupDragStart(e, idx)}
                      onDragOver={(e) => handleGroupDragOver(e, idx)}
                      onDrop={(e) => handleGroupDrop(e, idx)}
                      onClick={() => setActiveGroupId(g.id)}
                      className={`flex-none px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all whitespace-nowrap select-none ${activeGroupId === g.id
                        ? 'bg-md-primary dark:bg-md-dark-primary text-md-onPrimary dark:text-gray-900 shadow-sm'
                        : 'text-md-outline hover:text-md-onSurface dark:text-md-dark-outline dark:hover:text-md-dark-onSurface hover:bg-md-onSurface/5'
                        } ${draggedGroupIdx === idx ? 'opacity-40' : ''}`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>

                {/* Tools Area in Tabs */}
                <div className="flex items-center pl-1 border-l border-md-outline/10 gap-1 shrink-0">
                  {isAddingGroup ? (
                    <div className="flex items-center gap-1 animate-in fade-in duration-200">
                      <input
                        autoFocus
                        className="w-16 text-xs bg-transparent outline-none text-md-onSurface dark:text-md-dark-onSurface border-b border-md-primary"
                        placeholder="Name"
                        value={newGroupName}
                        onChange={e => setNewGroupName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') confirmAddGroup();
                          if (e.key === 'Escape') cancelAddGroup();
                        }}
                      />
                      <button onClick={confirmAddGroup} className="text-green-600 hover:bg-green-100 rounded-full p-0.5"><Check size={12} /></button>
                      <button onClick={cancelAddGroup} className="text-red-600 hover:bg-red-100 rounded-full p-0.5"><X size={12} /></button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={initiateAddGroup}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-md-outline hover:text-md-primary hover:bg-md-primary/10 transition-colors"
                        title="Add Group"
                      >
                        <Plus size={14} />
                      </button>
                      <button
                        onClick={() => setIsManagingGroups(true)}
                        className="w-6 h-6 flex items-center justify-center text-md-outline hover:text-md-primary hover:bg-md-primary/10 transition-colors"
                        title="Manage Groups"
                      >
                        <Settings size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Stock List */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 z-0 scrollbar-thin">
              {!activeGroup || activeGroup.stocks.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-md-outline dark:text-md-dark-outline/50 gap-3">
                  <div className="w-16 h-16 rounded-3xl bg-md-primaryContainer/30 dark:bg-md-dark-primaryContainer/30 flex items-center justify-center">
                    <Sparkles size={32} className="opacity-70 text-md-primary dark:text-md-dark-primary" />
                  </div>
                  <p className="text-sm font-medium">Add stocks to this group</p>
                </div>
              ) : (
                activeGroup.stocks.map((stock, idx) => {
                  const isUp = (stock.percent || 0) >= 0;
                  const isZero = stock.percent === 0;
                  const accentColor = isZero
                    ? 'text-md-outline'
                    : (isUp ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400');

                  return (
                    <div
                      key={stock.code}
                      draggable
                      onDragStart={(e) => handleDragStart(e, idx)}
                      onDragOver={(e) => handleDragOver(e, idx)}
                      onDrop={(e) => handleDrop(e, idx)}
                      onClick={() => openChart(stock)}
                      className={`group relative bg-md-surface dark:bg-md-dark-surface rounded-2xl p-3 shadow-elevation-1 hover:shadow-elevation-2 transition-all cursor-pointer overflow-hidden border border-transparent hover:border-md-primary/10 dark:hover:border-md-dark-primary/10 ${draggedStockIdx === idx ? 'opacity-40' : ''}`}
                    >
                      <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/40 to-white/0 dark:from-white/0 dark:via-white/5 dark:to-white/0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" style={{ backgroundSize: '200% 100%' }} />

                      <div className="flex items-center justify-between relative z-10">
                        <div className="flex items-center gap-3">
                          {/* Drag Handle */}
                          <div className="cursor-grab active:cursor-grabbing text-md-outline/30 hover:text-md-outline p-1 -ml-1">
                            <GripVertical size={14} />
                          </div>

                          <div>
                            <div className="font-bold text-base text-md-onSurface dark:text-md-dark-onSurface flex items-center gap-1">
                              {stock.name}
                              {stock.type === 'crypto' && <span className="bg-orange-500/10 text-orange-500 text-[9px] px-1 rounded">C</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="text-xs text-md-outline dark:text-md-dark-outline font-mono tracking-tight">{stock.code}</div>
                              <div className="text-[10px] text-md-outline/70 dark:text-md-dark-outline/70 font-medium">
                                成交 {formatAmount(stock.amount, stock.type)}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className={`text-base font-bold font-mono tracking-tight ${accentColor}`}>
                              {stock.price ? stock.price.toFixed(stock.type === 'crypto' && stock.price < 1 ? 4 : 2) : '--'}
                            </div>
                            <div className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md inline-block ${isZero
                              ? 'bg-md-surfaceContainer dark:bg-md-dark-surfaceContainer text-md-outline'
                              : (isUp ? 'bg-red-50 text-red-600 dark:bg-red-500/20 dark:text-red-300' : 'bg-green-50 text-green-700 dark:bg-green-500/20 dark:text-green-300')
                              }`}>
                              {stock.percent ? (isUp ? '+' : '') + stock.percent.toFixed(2) + '%' : '--'}
                            </div>
                          </div>

                          {/* Action Buttons (Slide in) */}
                          <div className="flex items-center w-0 overflow-hidden group-hover:w-16 opacity-0 group-hover:opacity-100 transition-all duration-300 gap-1">
                            {/* Pin Button */}
                            <button
                              onClick={(e) => pinStock(idx, e)}
                              title="Pin to top"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-md-outline/50 hover:text-md-primary hover:bg-md-primaryContainer/50 transition-colors"
                            >
                              <Pin size={14} className={idx === 0 ? "fill-current" : ""} />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={(e) => removeStock(stock.code, e)}
                              title="Delete"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-md-outline/50 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;

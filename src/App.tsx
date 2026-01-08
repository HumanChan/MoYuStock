import React, { useState, useEffect, useRef } from 'react';
import { Stock, Group } from './types';
import { searchStocks, getStockQuotes, getMarketFromSecid } from './services/eastMoneyService';
import { searchCrypto, getCryptoQuotes } from './services/binanceService';
import { fetchYahooStocks, isYahooStock, searchYahooStocks } from './services/yahooService';
import StockChart from './components/StockChart';
import ImportExportButtons from './components/ImportExportButtons';
import { useStorage } from './hooks/useStorage';
import { usePageVisibility } from './hooks/usePageVisibility';
import { Search, Plus, Trash2, Sun, Moon, Sparkles, GripVertical, Check, X, Settings, Bitcoin, TrendingUp, Info } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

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

  const [activeGroupId, setActiveGroupId, activeGroupLoaded] = useStorage<string>('active_group_id', 'default');

  // Ensure activeGroupId is valid after groups load
  useEffect(() => {
    if (groupsLoaded && groups.length > 0 && activeGroupLoaded) {
      // If current active group doesn't exist, fallback to first group
      if (!groups.find(g => g.id === activeGroupId)) {
        setActiveGroupId(groups[0].id);
      }
    }
  }, [groups, groupsLoaded, activeGroupId, activeGroupLoaded]);

  // Group Adding/Managing State
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [isManagingGroups, setIsManagingGroups] = useState(false);

  // --- State: UI & Search ---
  const [isDarkStored, setIsDarkStored] = useStorage<boolean>('is_dark_theme', false);
  const isDark = isDarkStored;
  const setIsDark = setIsDarkStored;

  const isVisible = usePageVisibility();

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
  const [selectedInfoStock, setSelectedInfoStock] = useState<Stock | null>(null);

  // Drag & Drop State (Groups)
  const [draggedGroupIdx, setDraggedGroupIdx] = useState<number | null>(null);

  //  // Helpers
  const activeGroupIndex = groups.findIndex(g => g.id === activeGroupId);
  const activeGroup = groups[activeGroupIndex] || groups[0]; // Fallback

  // Use ref to access latest activeGroup in polling effect without triggering re-runs
  const activeGroupRef = useRef(activeGroup);
  useEffect(() => {
    activeGroupRef.current = activeGroup;
  }, [activeGroup]);

  // Auto-height logic: if in list view, not managing groups, and stocks < 4
  const isCompact = view === 'list' && !isManagingGroups && activeGroup.stocks.length < 4;

  const getCurrencySymbol = (stock: Stock) => {
    if (stock.type === 'crypto') return '$';
    const market = stock.market || getMarketFromSecid(stock.secid);
    switch (market) {
      case 'HK': return 'HK$';
      case 'US': return '$';
      case 'KR': return '₩';
      case 'TW': return 'NT$';
      case 'JP': return '¥';
      case 'CN': default: return '¥';
    }
  };

  const getMarketDisplayName = (stock: Stock) => {
    if (stock.type === 'crypto') return 'Crypto';
    const market = stock.market || getMarketFromSecid(stock.secid);
    switch (market) {
      case 'HK': return '港股';
      case 'US': return '美股';
      case 'KR': return '韩股';
      case 'TW': return '台股';
      case 'JP': return '日股';
      case 'CN':
        if (stock.code.startsWith('6')) return '沪市';
        if (stock.code.startsWith('0') || stock.code.startsWith('3')) return '深市';
        return 'A股';
      default: return '其他';
    }
  };



  // Flash Effect State
  const [flashSet, setFlashSet] = useState<Set<string>>(new Set());
  const flashTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const triggerFlash = (code: string) => {
    setFlashSet(prev => {
      const newSet = new Set(prev);
      newSet.add(code);
      return newSet;
    });

    if (flashTimers.current.has(code)) {
      clearTimeout(flashTimers.current.get(code)!);
    }

    const timer = setTimeout(() => {
      setFlashSet(prev => {
        const newSet = new Set(prev);
        newSet.delete(code);
        return newSet;
      });
      flashTimers.current.delete(code);
    }, 500);

    flashTimers.current.set(code, timer);
  };


  // --- Effects ---

  // Stock & Crypto Adaptive Polling
  useEffect(() => {
    // 等待存储数据加载完成后再启动轮询
    if (!groupsLoaded) return;

    let isMounted = true;
    let timeoutId: NodeJS.Timeout;

    const fetchPrices = async () => {
      if (!isVisible) return;

      const currentGroup = activeGroupRef.current;
      if (!currentGroup || currentGroup.stocks.length === 0 || isManagingGroups) {
        timeoutId = setTimeout(fetchPrices, 1000);
        return;
      }

      // --- Migration Logic for US Stocks ---
      // Check for stocks that look like US stocks (pure alpha) but have legacy secid (same as code)
      // We want to migrate them to EastMoney format (e.g. "AAPL" -> "105.AAPL")
      const stocksToMigrate = currentGroup.stocks.filter(s =>
        /^[A-Z]+$/.test(s.code) && s.secid === s.code && s.type !== 'crypto'
      );

      if (stocksToMigrate.length > 0) {
        console.log("Migrating US stocks:", stocksToMigrate.map(s => s.code));
        // Perform migration one by one to avoid flooding search API
        const migratedStocks = [...currentGroup.stocks];
        let migrationHappened = false;

        for (const stock of stocksToMigrate) {
          try {
            const results = await searchStocks(stock.code);
            // Find best match: exact code match and market is US
            const match = results.find(r => r.code === stock.code && r.market === 'US');
            if (match) {
              const idx = migratedStocks.findIndex(s => s.code === stock.code);
              if (idx !== -1) {
                migratedStocks[idx] = {
                  ...migratedStocks[idx],
                  secid: match.secid,
                  market: 'US',
                  name: match.name // Update name if needed, or keep existing
                };
                migrationHappened = true;
              }
            }
          } catch (e) {
            console.error(`Failed to migrate ${stock.code}`, e);
          }
        }

        if (migrationHappened && isMounted) {
          setGroups(prevGroups => {
            const newGroups = [...prevGroups];
            const gIdx = newGroups.findIndex(g => g.id === activeGroupId);
            if (gIdx !== -1) {
              newGroups[gIdx].stocks = migratedStocks;
            }
            return newGroups;
          });
          // Continue to next poll cycle to fetch prices with new secids
          timeoutId = setTimeout(fetchPrices, 100);
          return;
        }
      }
      // -------------------------------------

      // 1. Yahoo Stocks (Only explicit Yahoo suffixes now)
      const yahooSymbols = currentGroup.stocks
        .filter(s => s.type !== 'crypto' && isYahooStock(s.code))
        .map(s => s.code);

      // 2. EastMoney Stocks (Everything else: CN, US, HK)
      const emSecids = currentGroup.stocks
        .filter(s => s.type !== 'crypto' && !isYahooStock(s.code))
        .map(s => s.secid);

      // 3. Crypto
      const cryptoSymbols = currentGroup.stocks
        .filter(s => s.type === 'crypto')
        .map(s => s.secid);

      const promises: Promise<Partial<Stock>[]>[] = [];

      if (emSecids.length > 0) promises.push(getStockQuotes(emSecids));
      if (cryptoSymbols.length > 0) promises.push(getCryptoQuotes(cryptoSymbols));
      if (yahooSymbols.length > 0) promises.push(fetchYahooStocks(yahooSymbols));

      if (promises.length > 0) {
        try {
          const results = await Promise.all(promises);
          const updates = results.flat();

          if (isMounted && updates.length > 0) {
            setGroups(prevGroups => {
              const newGroups = [...prevGroups];
              const gIdx = newGroups.findIndex(g => g.id === activeGroupId);
              if (gIdx === -1) return prevGroups;

              const currentStocks = newGroups[gIdx].stocks;
              let hasChange = false;

              const updatedStocks = currentStocks.map(s => {
                const update = updates.find(u => u.code === s.code);
                if (update && update.price !== s.price) {
                  hasChange = true;
                  triggerFlash(s.code);
                  return { ...s, ...update };
                }
                return s;
              });

              if (hasChange) {
                newGroups[gIdx].stocks = updatedStocks;
                return newGroups;
              }
              return prevGroups;
            });
          }
        } catch (e) {
          console.error("Poll failed", e);
        }
      }

      // Adaptive Interval
      const interval = 1000;
      if (isMounted) {
        timeoutId = setTimeout(fetchPrices, interval);
      }
    };

    fetchPrices();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [groupsLoaded, activeGroupId, isManagingGroups, isVisible]);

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
        try {
          const [emResults, yahooResults] = await Promise.all([
            searchStocks(searchQuery),
            searchYahooStocks(searchQuery)
          ]);
          // Merge results, prioritizing EastMoney for now as it's the primary source for CN stocks
          // Deduplication logic could be added here if needed
          results = [...emResults, ...yahooResults];
        } catch (e) {
          console.error("Search failed", e);
          results = [];
        }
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
      <Card className={`w-[400px] mx-auto relative border-border transition-all duration-300 ease-in-out ${view === 'chart' ? 'h-[400px]' : (selectedInfoStock ? 'h-[500px]' : (isCompact ? 'h-fit' : 'h-[400px]'))} flex flex-col shadow-xl rounded-none`}>

        {view === 'chart' && selectedStock ? (
          <div className="z-10 h-full bg-background overflow-hidden">
            <StockChart stock={selectedStock} onBack={() => setView('list')} isDark={isDark} />
          </div>
        ) : isManagingGroups ? (
          // --- Manage Groups View ---
          <div className="z-10 flex flex-col h-full bg-background animate-in fade-in duration-200 overflow-hidden">
            <div className="p-4 flex items-center justify-between border-b">
              <h2 className="font-bold text-lg">Manage Groups</h2>
              <Button variant="ghost" size="icon" onClick={() => setIsManagingGroups(false)}>
                <Check size={18} />
              </Button>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-2">
                {groups.map((group, idx) => (
                  <div
                    key={group.id}
                    draggable
                    onDragStart={(e) => handleGroupDragStart(e, idx)}
                    onDragOver={(e) => handleGroupDragOver(e, idx)}
                    onDrop={(e) => handleGroupDrop(e, idx)}
                    className={cn(
                      "flex items-center gap-3 p-3 bg-muted/50 rounded-xl border border-transparent hover:border-primary/20",
                      draggedGroupIdx === idx && "opacity-40"
                    )}
                  >
                    <div className="cursor-grab text-muted-foreground/50 hover:text-muted-foreground">
                      <GripVertical size={16} />
                    </div>
                    <Input
                      className="flex-1 bg-transparent border-none shadow-none focus-visible:ring-0 font-medium text-sm h-auto p-0"
                      value={group.name}
                      onChange={(e) => renameGroup(group.id, e.target.value)}
                      placeholder="Group Name"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteGroup(group.id)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="p-4 bg-muted/20 text-center text-xs text-muted-foreground border-t">
              Drag to reorder • Edit names directly
              <div className="mt-3 flex justify-center">
                <ImportExportButtons
                  groups={groups}
                  onImport={(importedGroups: Group[]) => {
                    const newGroups = [...groups];
                    importedGroups.forEach((impGroup: Group) => {
                      const existingGroupIndex = newGroups.findIndex(g => g.id === impGroup.id);
                      if (existingGroupIndex !== -1) {
                        // Merge stocks: add if not exists
                        const existingStocks = newGroups[existingGroupIndex].stocks;
                        const newStocks = impGroup.stocks.filter((s: Stock) => !existingStocks.some(es => es.code === s.code));
                        newGroups[existingGroupIndex].stocks = [...existingStocks, ...newStocks];
                      } else {
                        // Add new group
                        newGroups.push(impGroup);
                      }
                    });
                    setGroups(newGroups);
                    alert('Import successful!');
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          // --- Main List View ---
          <div className="flex flex-col h-full overflow-hidden">
            {/* Header: Search & Theme */}
            <div className="p-4 pb-2 flex gap-3 items-center z-30 relative bg-background">
              <div className="flex-1 relative group flex gap-2">
                {/* Search Bar Container */}
                <div className="flex-1 relative">
                  <div className="relative flex items-center">
                    {/* Search Type Toggle */}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setSearchMode(prev => prev === 'stock' ? 'crypto' : 'stock');
                        setSearchQuery('');
                        setSearchResults([]);
                      }}
                      className={cn(
                        "absolute left-1 h-7 w-7 rounded-md transition-all shrink-0 z-10",
                        searchMode === 'stock'
                          ? 'text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20'
                          : 'text-orange-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20'
                      )}
                      title={searchMode === 'stock' ? "Switch to Crypto" : "Switch to Stocks"}
                    >
                      {searchMode === 'stock' ? <TrendingUp size={16} strokeWidth={2.5} /> : <Bitcoin size={16} strokeWidth={2.5} />}
                    </Button>

                    <Input
                      type="text"
                      placeholder={searchMode === 'stock' ? "Search Stocks..." : "Search Crypto..."}
                      className="pl-10 pr-8 h-9 bg-muted/50 border-transparent focus-visible:bg-background focus-visible:border-input transition-all"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <div className="absolute right-2.5 top-2.5 text-muted-foreground">
                      {isSearching ? (
                        <div className="animate-spin h-4 w-4 border-2 border-primary rounded-full border-t-transparent"></div>
                      ) : (
                        <Search size={16} />
                      )}
                    </div>
                  </div>
                </div>

                {/* Search Dropdown */}
                {searchResults.length > 0 && (
                  <Card className="absolute top-10 left-0 right-0 z-50 animate-in fade-in zoom-in-95 duration-200 origin-top shadow-xl border-border/50">
                    <ScrollArea className="h-48">
                      <div className="p-1">
                        {searchResults.map(res => (
                          <Button
                            key={res.code}
                            variant="ghost"
                            className="w-full justify-between h-auto py-2 px-3"
                            onClick={() => addStock(res)}
                          >
                            <div className="flex flex-col items-start">
                              <span className="font-semibold text-sm">{res.name}</span>
                              <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
                                {res.type === 'crypto' && <Bitcoin size={10} />}
                                {res.code}
                              </span>
                            </div>
                            <Plus size={16} className="text-muted-foreground" />
                          </Button>
                        ))}
                      </div>
                    </ScrollArea>
                  </Card>
                )}
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                className="h-9 w-9 rounded-full shrink-0"
              >
                {isDark ? <Sun size={16} className="text-yellow-400" /> : <Moon size={16} className="text-primary" />}
              </Button>
            </div>

            {/* Group Tabs - Segmented Style */}
            <div className="px-4 pb-2 z-20 relative bg-background">
              <div className="flex items-center gap-2 bg-muted p-1 rounded-lg">
                {/* Use simple div with overflow for tabs to avoid ScrollArea issues in horizontal flex */}
                <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-1">
                  {groups.map((g, idx) => (
                    <div
                      key={g.id}
                      draggable
                      onDragStart={(e) => handleGroupDragStart(e, idx)}
                      onDragOver={(e) => handleGroupDragOver(e, idx)}
                      onDrop={(e) => handleGroupDrop(e, idx)}
                      className={cn(draggedGroupIdx === idx && "opacity-40")}
                    >
                      <Button
                        variant={activeGroupId === g.id ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => setActiveGroupId(g.id)}
                        className={cn(
                          "h-7 px-3 text-xs font-medium rounded-md whitespace-nowrap",
                          activeGroupId === g.id && "bg-background shadow-sm text-foreground hover:bg-background"
                        )}
                      >
                        {g.name}
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Tools Area in Tabs */}
                <div className="flex items-center pl-1 border-l gap-1 shrink-0">
                  {isAddingGroup ? (
                    <div className="flex items-center gap-1 animate-in fade-in duration-200">
                      <Input
                        autoFocus
                        className="w-20 h-7 text-xs px-1"
                        placeholder="Name"
                        value={newGroupName}
                        onChange={e => setNewGroupName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') confirmAddGroup();
                          if (e.key === 'Escape') cancelAddGroup();
                        }}
                      />
                      <Button variant="ghost" size="icon" onClick={confirmAddGroup} className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-100"><Check size={12} /></Button>
                      <Button variant="ghost" size="icon" onClick={cancelAddGroup} className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-100"><X size={12} /></Button>
                    </div>
                  ) : (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={initiateAddGroup}
                        className="h-7 w-7"
                        title="Add Group"
                      >
                        <Plus size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setIsManagingGroups(true)}
                        className="h-7 w-7"
                        title="Manage Groups"
                      >
                        <Settings size={14} />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Stock List */}
            <ScrollArea className={cn("px-4 pb-4", isCompact ? "h-auto" : "flex-1")}>
              <div className="space-y-2.5">
                {!activeGroup || activeGroup.stocks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-3">
                    <div className="w-16 h-16 rounded-3xl bg-muted/50 flex items-center justify-center">
                      <Sparkles size={32} className="opacity-70" />
                    </div>
                    <p className="text-sm font-medium">Add stocks to this group</p>
                  </div>
                ) : (
                  activeGroup.stocks.map((stock, idx) => {
                    const isUp = (stock.percent || 0) >= 0;
                    const isZero = stock.percent === 0;
                    const accentColor = isZero
                      ? 'text-muted-foreground'
                      : (isUp ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400');

                    return (
                      <Card
                        key={stock.code}
                        draggable
                        onDragStart={(e) => handleDragStart(e, idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDrop={(e) => handleDrop(e, idx)}
                        onClick={() => openChart(stock)}
                        className={cn(
                          "group relative overflow-hidden transition-all cursor-pointer hover:border-primary/50",
                          draggedStockIdx === idx && "opacity-40",
                          flashSet.has(stock.code) && "bg-primary/10 duration-75"
                        )}
                      >
                        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" style={{ backgroundSize: '200% 100%' }} />

                        <div className="p-3 flex items-center justify-between relative z-10">
                          <div className="flex items-center gap-3">
                            {/* Drag Handle */}
                            <div className="cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground p-1 -ml-1">
                              <GripVertical size={14} />
                            </div>

                            <div>
                              <div className="font-bold text-base flex items-center gap-1">
                                {stock.name}
                                {stock.type === 'crypto' && <span className="bg-orange-500/10 text-orange-500 text-[9px] px-1 rounded">C</span>}
                                <span className="bg-muted text-muted-foreground text-[9px] px-1 rounded">{getMarketDisplayName(stock)}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="text-xs text-muted-foreground font-mono tracking-tight">{stock.code}</div>
                                <div className="text-[10px] text-muted-foreground/70 font-medium">
                                  成交 {getCurrencySymbol(stock)}{formatAmount(stock.amount, stock.type)}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <div className={`text-base font-bold font-mono tracking-tight ${accentColor}`}>
                                {stock.price != null ? getCurrencySymbol(stock) + stock.price.toFixed(stock.type === 'crypto' && stock.price < 1 ? 4 : 2) : '--'}
                              </div>
                              <div className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md inline-block ${isZero
                                ? 'bg-muted text-muted-foreground'
                                : (isUp ? 'bg-red-50 text-red-600 dark:bg-red-500/20 dark:text-red-300' : 'bg-green-50 text-green-700 dark:bg-green-500/20 dark:text-green-300')
                                }`}>
                                {stock.percent != null ? (isUp ? '+' : '') + stock.percent.toFixed(2) + '%' : '--'}
                              </div>
                            </div>

                            {/* Action Buttons (Slide in) */}
                            <div className="flex items-center w-0 overflow-hidden group-hover:w-16 opacity-0 group-hover:opacity-100 transition-all duration-300 gap-1">
                              {/* Info Button */}
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedInfoStock(stock);
                                }}
                                title="详细信息"
                                className="h-7 w-7 text-muted-foreground hover:text-primary hidden group-hover:flex"
                              >
                                <Info size={14} />
                              </Button>

                              {/* Delete Button */}
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => removeStock(stock.code, e)}
                                title="Delete"
                                className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        )}
      </Card>
      {/* Stock Info Dialog */}
      <Dialog open={!!selectedInfoStock} onOpenChange={(open) => !open && setSelectedInfoStock(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedInfoStock?.name}
              <span className="text-sm font-normal text-muted-foreground font-mono">{selectedInfoStock?.code}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              实时行情数据仅供参考，请以交易所实际数据为准。
            </DialogDescription>
          </DialogHeader>

          {selectedInfoStock && (
            <div className="grid grid-cols-3 gap-4 py-4">
              {/* Row 1 */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">昨收</span>
                <span className="font-mono font-medium">{selectedInfoStock.preClose != null ? getCurrencySymbol(selectedInfoStock) + selectedInfoStock.preClose.toFixed(2) : '--'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">今开</span>
                <span className={cn("font-mono font-medium", selectedInfoStock.open && selectedInfoStock.preClose ? (selectedInfoStock.open > selectedInfoStock.preClose ? 'text-red-500' : (selectedInfoStock.open < selectedInfoStock.preClose ? 'text-green-500' : '')) : '')}>
                  {selectedInfoStock.open != null ? getCurrencySymbol(selectedInfoStock) + selectedInfoStock.open.toFixed(2) : '--'}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">振幅</span>
                <span className="font-mono font-medium">
                  {selectedInfoStock.high && selectedInfoStock.low && selectedInfoStock.preClose
                    ? ((selectedInfoStock.high - selectedInfoStock.low) / selectedInfoStock.preClose * 100).toFixed(2) + '%'
                    : '--'}
                </span>
              </div>

              {/* Row 2 */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">最高</span>
                <span className="font-mono font-medium text-red-500">{selectedInfoStock.high != null ? getCurrencySymbol(selectedInfoStock) + selectedInfoStock.high.toFixed(2) : '--'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">最低</span>
                <span className="font-mono font-medium text-green-500">{selectedInfoStock.low != null ? getCurrencySymbol(selectedInfoStock) + selectedInfoStock.low.toFixed(2) : '--'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">量比</span>
                <span className={cn("font-mono font-medium", (selectedInfoStock.volumeRatio || 0) > 1 ? 'text-red-500' : 'text-green-500')}>
                  {selectedInfoStock.volumeRatio != null ? selectedInfoStock.volumeRatio.toFixed(2) : '--'}
                </span>
              </div>

              {/* Row 3 */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">成交量</span>
                <span className="font-mono font-medium">{selectedInfoStock.volume != null ? (selectedInfoStock.volume / 10000).toFixed(2) + '万' : '--'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">成交额</span>
                <span className={cn("font-mono font-medium", (selectedInfoStock.amount || 0) > 10000000000 ? 'text-red-500' : '')}>
                  {selectedInfoStock.amount != null ? getCurrencySymbol(selectedInfoStock) + (selectedInfoStock.amount / 100000000).toFixed(2) + '亿' : '--'}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">换手率</span>
                <span className="font-mono font-medium">{selectedInfoStock.turnoverRate != null ? selectedInfoStock.turnoverRate.toFixed(2) + '%' : '--'}</span>
              </div>

              {/* Row 4 */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">市盈(动)</span>
                <span className="font-mono font-medium">{selectedInfoStock.peDynamic != null ? selectedInfoStock.peDynamic.toFixed(2) : '--'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">市盈(静)</span>
                <span className="font-mono font-medium">{selectedInfoStock.peStatic != null ? selectedInfoStock.peStatic.toFixed(2) : '--'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">市盈(TTM)</span>
                <span className="font-mono font-medium">{selectedInfoStock.peTTM != null ? selectedInfoStock.peTTM.toFixed(2) : '--'}</span>
              </div>

              {/* Row 5 */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">市净率</span>
                <span className="font-mono font-medium">{selectedInfoStock.pb != null ? selectedInfoStock.pb.toFixed(2) : '--'}</span>
              </div>
              <div className="flex flex-col gap-1 col-span-2">
                <span className="text-xs text-muted-foreground">总市值</span>
                <span className="font-mono font-medium">{selectedInfoStock.marketCap != null ? getCurrencySymbol(selectedInfoStock) + (selectedInfoStock.marketCap / 100000000).toFixed(2) + '亿' : '--'}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default App;

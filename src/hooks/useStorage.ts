import { useState, useEffect, useRef } from 'react';

// Hook for persistent storage (Chrome Storage in prod, localStorage in dev)
export function useStorage<T>(key: string, initialValue: T) {
    const [storedValue, setStoredValue] = useState<T>(initialValue);
    const [loaded, setLoaded] = useState(false);

    // Use a ref to track if we are currently loading data to prevent overwriting
    // storage with initialValue before load completes.
    const isFirstLoad = useRef(true);

    useEffect(() => {
        const loadData = async () => {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    const result = await chrome.storage.local.get([key]);
                    if (result[key] !== undefined) {
                        setStoredValue(result[key]);
                    }
                } else {
                    // Fallback to localStorage
                    const item = localStorage.getItem(key);
                    if (item) {
                        setStoredValue(JSON.parse(item));
                    }
                }
            } catch (error) {
                console.error("Storage load error", error);
            } finally {
                setLoaded(true);
                isFirstLoad.current = false;
            }
        };

        loadData();
    }, [key]);

    // Sync to storage whenever storedValue changes
    useEffect(() => {
        // Only save if we have finished loading (to avoid overwriting storage with initial state)
        if (!isFirstLoad.current && loaded) {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({ [key]: storedValue });
                } else {
                    localStorage.setItem(key, JSON.stringify(storedValue));
                }
            } catch (error) {
                console.error("Storage set error", error);
            }
        }
    }, [storedValue, key, loaded]);

    return [storedValue, setStoredValue, loaded] as const;
}

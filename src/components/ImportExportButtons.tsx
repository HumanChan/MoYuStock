import React, { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Upload } from 'lucide-react';
import { Group } from '../types';

interface ImportExportButtonsProps {
    groups: Group[];
    onImport: (groups: Group[]) => void;
}

const ImportExportButtons: React.FC<ImportExportButtonsProps> = ({ groups, onImport }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleExport = () => {
        const dataStr = JSON.stringify(groups, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `moyustock_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const json = event.target?.result as string;
                const importedGroups = JSON.parse(json);

                if (!Array.isArray(importedGroups)) {
                    alert('Invalid file format: Root must be an array of groups.');
                    return;
                }

                // Basic validation
                const isValid = importedGroups.every(g => g.id && g.name && Array.isArray(g.stocks));
                if (!isValid) {
                    alert('Invalid file format: Groups must have id, name, and stocks array.');
                    return;
                }

                if (confirm(`Found ${importedGroups.length} groups. Import and merge?`)) {
                    onImport(importedGroups);
                }
            } catch (err) {
                console.error("Import failed", err);
                alert('Failed to parse JSON file.');
            } finally {
                // Reset input so same file can be selected again
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        };
        reader.readAsText(file);
    };

    return (
        <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExport} className="h-8 text-xs gap-1">
                <Download size={14} />
                Export
            </Button>
            <Button variant="outline" size="sm" onClick={handleImportClick} className="h-8 text-xs gap-1">
                <Upload size={14} />
                Import
            </Button>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".json"
                className="hidden"
            />
        </div>
    );
};

export default ImportExportButtons;

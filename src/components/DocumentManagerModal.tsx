import React, {useState} from 'react';
import {CheckCircle2, Circle, Download, FileText, Trash2, Upload, X} from 'lucide-react';
import {getSuggestedDocuments} from '../data/seedCases';
import type {CaseDocument, LegalCase} from '../types/legal';
import {getDocumentBlob, saveDocumentBlob} from '../utils/storage';

interface DocumentManagerModalProps {
  legalCase: LegalCase;
  onClose: () => void;
  onAddDocument: (caseId: string, doc: CaseDocument, base64Data: string) => void;
  onDeleteDocument: (caseId: string, docId: string) => void;
}

export const DocumentManagerModal: React.FC<DocumentManagerModalProps> = ({
  legalCase,
  onClose,
  onAddDocument,
  onDeleteDocument,
}) => {
  const suggestions = getSuggestedDocuments(legalCase);
  const [selectedCategory, setSelectedCategory] = useState(suggestions[0] || 'Court Document');
  const [uploadNote, setUploadNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Please choose a file smaller than 5 MB for offline browser storage.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const docId = `doc-${Date.now()}`;
      try {
        await saveDocumentBlob(docId, dataUrl);
      } catch {
        setErrorMsg('Unable to save file to local browser storage. Please check browser storage permissions.');
        return;
      }
      const newDoc: CaseDocument = {
        id: docId,
        name: file.name,
        category: selectedCategory,
        fileType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString().slice(0, 10),
        uploadedBy: legalCase.caseHandleBy,
        note: uploadNote.trim() || undefined,
      };
      onAddDocument(legalCase.id, newDoc, dataUrl);
      setUploadNote('');
      e.target.value = '';
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadDoc = async (doc: CaseDocument) => {
    try {
      const blobUrl = await getDocumentBlob(doc.id);
      if (!blobUrl) {
        setErrorMsg(
          `"${doc.name}" is a sample/reference record with no local file attached on this browser.`
        );
        return;
      }
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = doc.name;
      a.click();
    } catch {
      setErrorMsg('Unable to access local document storage.');
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const attachedCategories = new Set(legalCase.documents.map((d) => d.category));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Case Documents · {legalCase.caseNo}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {legalCase.clientName} · Stage: {legalCase.stage} · Vehicle: {legalCase.vehicleStatus}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close document manager"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Suggested Document Checklist */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Suggested Documents for {legalCase.stage}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Click any suggested document type to pre-select it for upload below.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {suggestions.map((item) => {
                const done = attachedCategories.has(item);
                const isSelected = selectedCategory === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSelectedCategory(item)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1E3A5F] bg-sky-50/70 dark:bg-sky-950/30 text-slate-950 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                    )}
                    <span className="font-medium truncate">{item}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Upload Control */}
          <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Document Type
                </label>
                <input
                  type="text"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={uploadNote}
                  onChange={(e) => setUploadNote(e.target.value)}
                  placeholder="e.g., Certified by Court Registrar"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162d4a] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Attach File (PDF / Image / Doc)
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Stored locally in browser IndexedDB for offline access
              </span>
            </div>

            {errorMsg && (
              <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
            )}
          </div>

          {/* Attached Files List */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Attached Files ({legalCase.documents.length})
            </h3>
            {legalCase.documents.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-lg">
                No documents attached yet. Choose a suggested document type above to upload.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {legalCase.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <FileText className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {doc.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {doc.category} · {formatBytes(doc.sizeBytes)} · {doc.uploadedAt} · {doc.uploadedBy}
                        </div>
                        {doc.note && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                            {doc.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadDoc(doc)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        title="Download / Open"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(legalCase.id, doc.id)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        title="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

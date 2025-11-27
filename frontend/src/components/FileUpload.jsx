import React, { useState, useCallback, useRef } from 'react';

const CHUNK_SIZE = 1024 * 1024; // 1MB chunks
const MIN_SIZE = 5 * 1024 * 1024; // 5MB

const FileUpload = () => {
    const [file, setFile] = useState(null);
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState('idle'); // idle, uploading, success, error, cancelled
    const [message, setMessage] = useState('');
    const abortControllerRef = useRef(null);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            validateAndSetFile(e.dataTransfer.files[0]);
        }
    }, []);

    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
    }, []);

    const handleFileSelect = (e) => {
        if (e.target.files && e.target.files[0]) {
            validateAndSetFile(e.target.files[0]);
        }
    };

    const validateAndSetFile = (selectedFile) => {
        setStatus('idle');
        setProgress(0);
        setMessage('');

        if (selectedFile.size < MIN_SIZE) {
            setStatus('error');
            setMessage(`File is too small (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB). Minimum size is 5MB.`);
            setFile(null);
            return;
        }

        setFile(selectedFile);
        setMessage(`Selected: ${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)`);
    };

    const cancelUpload = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
            setStatus('cancelled');
            setMessage('Upload cancelled by user.');
            setProgress(0);
        }
    };

    const uploadFile = async () => {
        if (!file) return;

        setStatus('uploading');
        setProgress(0);
        setMessage('Starting upload...');
        
        // Create a new AbortController for this upload session
        abortControllerRef.current = new AbortController();
        const signal = abortControllerRef.current.signal;

        try {
            // 1. Initialize
            const initRes = await fetch('http://localhost:3000/upload-init', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: file.name, size: file.size }),
                signal
            });

            if (!initRes.ok) {
                const err = await initRes.json();
                throw new Error(err.error || 'Initialization failed');
            }

            // 2. Upload Chunks
            const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
            let uploadedChunks = 0;

            for (let start = 0; start < file.size; start += CHUNK_SIZE) {
                if (signal.aborted) throw new Error('Upload cancelled');

                // Artificial delay for localhost testing so you can see the progress and cancel button
                await new Promise(resolve => setTimeout(resolve, 500));

                const chunk = file.slice(start, start + CHUNK_SIZE);
                const chunkIndex = Math.floor(start / CHUNK_SIZE);

                const res = await fetch(`http://localhost:3000/upload-chunk?filename=${encodeURIComponent(file.name)}&chunkIndex=${chunkIndex}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/octet-stream' },
                    body: chunk,
                    signal
                });

                if (!res.ok) {
                    throw new Error('Chunk upload failed');
                }

                uploadedChunks++;
                const percent = Math.round((uploadedChunks / totalChunks) * 100);
                setProgress(percent);
            }

            // 3. Finalize
            setMessage('Finalizing upload...');
            const finalRes = await fetch('http://localhost:3000/upload-finalize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: file.name }),
                signal
            });

            if (!finalRes.ok) {
                const err = await finalRes.json();
                throw new Error(err.error || 'Finalization failed');
            }

            setStatus('success');
            setMessage('Upload completed successfully!');
            setFile(null); 
            abortControllerRef.current = null;

        } catch (err) {
            if (err.name === 'AbortError' || err.message === 'Upload cancelled') {
                setStatus('cancelled');
                setMessage('Upload cancelled.');
            } else {
                console.error(err);
                setStatus('error');
                setMessage(`Upload failed: ${err.message}`);
            }
            abortControllerRef.current = null;
        }
    };

    return (
        <div className="file-upload">
            <div 
                className={`drop-zone ${status === 'uploading' ? 'disabled' : ''}`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => status !== 'uploading' && document.getElementById('fileInput').click()}
            >
                <input 
                    type="file" 
                    id="fileInput" 
                    style={{ display: 'none' }} 
                    onChange={handleFileSelect} 
                    disabled={status === 'uploading'}
                />
                <span className="icon-upload">☁️</span>
                <h3>Drag & Drop or Click to Upload</h3>
                <p>Supports large files (Min 5MB)</p>
            </div>

            {message && (
                <div className={`status-msg ${status}`}>
                    {status === 'success' && '✅ '}
                    {status === 'error' && '❌ '}
                    {status === 'cancelled' && '⚠️ '}
                    {message}
                </div>
            )}

            {status === 'uploading' && (
                <div className="progress-container">
                    <div className="progress-bar" style={{ width: `${progress}%` }}></div>
                </div>
            )}

            {file && status !== 'uploading' && status !== 'success' && (
                <button onClick={uploadFile}>
                    Start Upload
                </button>
            )}

            {status === 'uploading' && (
                <button className="cancel-btn" onClick={cancelUpload}>
                    Cancel Upload
                </button>
            )}
        </div>
    );
};

export default FileUpload;

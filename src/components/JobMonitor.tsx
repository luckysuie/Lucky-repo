import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc, query, onSnapshot, deleteDoc, doc, serverTimestamp, where, getDocs, updateDoc } from 'firebase/firestore';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { Trash2, Play, RefreshCw, CheckCircle2, XCircle, AlertCircle, Loader2, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { analyzeJobFit } from '../lib/gemini';
import { format } from 'date-fns';

export default function JobMonitor() {
  const [postings, setPostings] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const qP = query(collection(db, 'job_postings'));
    const unsubP = onSnapshot(qP, (snapshot) => {
      setPostings(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any)).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
    });

    const qC = query(collection(db, 'candidates'));
    const unsubC = onSnapshot(qC, (snapshot) => {
      setCandidates(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => { unsubP(); unsubC(); };
  }, []);

  const handleBulkPaste = async () => {
    if (!selectedCandidate) {
      toast.error('Please select a candidate first');
      return;
    }
    
    // Expected format: Role \t TinyURL \t Date \t Company \t Source
    const lines = bulkText.split('\n').filter(l => l.trim());
    if (lines.length === 0) return;

    setIsProcessing(true);
    try {
      for (const line of lines) {
        const [role, tinyUrl, date, company, source] = line.split('\t');
        if (!role || !tinyUrl) continue;

        await addDoc(collection(db, 'job_postings'), {
          candidateId: selectedCandidate,
          role: role.trim(),
          tinyUrl: tinyUrl.trim(),
          date: date?.trim() || format(new Date(), 'yyyy-MM-dd'),
          company: company?.trim() || 'Unknown',
          source: source?.trim() || 'LinkedIn',
          status: 'pending',
          createdAt: serverTimestamp()
        });
      }
      setBulkText('');
      toast.success(`Imported ${lines.length} postings`);
    } catch (error) {
      toast.error('Failed to import postings');
    } finally {
      setIsProcessing(false);
    }
  };

  const runAnalysis = async (posting: any) => {
    const candidate = candidates.find(c => c.id === posting.candidateId);
    if (!candidate) return;

    try {
      await updateDoc(doc(db, 'job_postings', posting.id), { status: 'analyzing' });

      // 1. Resolve URL
      const resolveRes = await fetch('/api/resolve-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: posting.tinyUrl })
      });
      const { finalUrl } = await resolveRes.json();

      // 2. Scrape Job
      const scrapeRes = await fetch('/api/scrape-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: finalUrl })
      });
      const { content, isEasyApply } = await scrapeRes.json();

      // 3. AI Analysis
      const analysis = await analyzeJobFit(content, candidate);
      
      // 4. Update Firestore
      await updateDoc(doc(db, 'job_postings', posting.id), {
        finalUrl,
        status: 'completed',
        analysis: {
          ...analysis,
          isEasyApply
        }
      });

      toast.success(`Analysis complete for ${posting.role}`);
    } catch (error) {
      console.error(error);
      await updateDoc(doc(db, 'job_postings', posting.id), { status: 'failed' });
      toast.error(`Analysis failed for ${posting.role}`);
    }
  };

  const clearAll = async () => {
    if (!confirm('Are you sure you want to clear all postings?')) return;
    const snapshot = await getDocs(collection(db, 'job_postings'));
    for (const d of snapshot.docs) {
      await deleteDoc(doc(db, 'job_postings', d.id));
    }
    toast.success('All postings cleared');
  };

  const getCandidateName = (id: string) => candidates.find(c => c.id === id)?.name || 'Unknown';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-indigo-800">Job Monitor</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={clearAll} className="text-red-600 hover:text-red-700">Clear All</Button>
          <Button variant="secondary" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Sync Google Sheets
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Ingestion Panel */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Manual Ingestion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Candidate</label>
              <Select value={selectedCandidate} onValueChange={setSelectedCandidate}>
                <SelectTrigger><SelectValue placeholder="Select Candidate" /></SelectTrigger>
                <SelectContent>
                  {candidates.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Bulk Paste (Role \t URL \t Date \t Co \t Src)</label>
              <textarea 
                className="w-full h-48 p-3 text-xs border rounded-md font-mono"
                placeholder="Paste rows from Google Sheet here..."
                value={bulkText}
                onChange={e => setBulkText(e.target.value)}
              />
              <Button className="w-full" onClick={handleBulkPaste} disabled={isProcessing}>
                {isProcessing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                Process Rows
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Monitoring Table */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Recent Postings</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Role / Company</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Analysis</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {postings.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-sm font-medium">{getCandidateName(p.candidateId)}</TableCell>
                    <TableCell>
                      <div className="text-sm font-bold">{p.role}</div>
                      <div className="text-xs text-slate-500">{p.company} • {p.source}</div>
                      <a href={p.tinyUrl} target="_blank" className="text-[10px] text-blue-600 flex items-center gap-1 hover:underline">
                        <Link2 className="w-3 h-3" /> {p.tinyUrl}
                      </a>
                    </TableCell>
                    <TableCell>
                      <Badge variant={
                        p.status === 'completed' ? 'default' : 
                        p.status === 'failed' ? 'destructive' : 
                        'secondary'
                      } className="capitalize">
                        {p.status === 'analyzing' && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {p.analysis ? (
                        <div className="space-y-1">
                          <div className="flex gap-1">
                            {p.analysis.isEasyApply && <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50">EA</Badge>}
                            {p.analysis.isGoodFit ? (
                              <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50">Good Fit</Badge>
                            ) : (
                              <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50">Not Fit</Badge>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 max-w-[200px] truncate" title={p.analysis.fitReason}>
                            {p.analysis.fitReason}
                          </div>
                        </div>
                      ) : (
                        <Button size="sm" variant="ghost" className="text-blue-600" onClick={() => runAnalysis(p)}>
                          Analyze Now
                        </Button>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-slate-400 hover:text-red-600"
                        onClick={() => deleteDoc(doc(db, 'job_postings', p.id))}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc, query, onSnapshot, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Trash2, Plus, FileSearch, Loader2, Upload, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { parseResume } from '../lib/gemini';

export default function CandidateMaster() {
  const [candidates, setCandidates] = useState<any[]>([]);
  const [masters, setMasters] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    technology: '',
    teamLead: '',
    rmPerson: '',
    mentoringLead: '',
    experience: 0,
    resumeText: ''
  });

  useEffect(() => {
    const qC = query(collection(db, 'candidates'));
    const unsubC = onSnapshot(qC, (snapshot) => {
      setCandidates(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const qM = query(collection(db, 'master_fields'));
    const unsubM = onSnapshot(qM, (snapshot) => {
      setMasters(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => { unsubC(); unsubM(); };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    const formDataFile = new FormData();
    formDataFile.append('resume', file);

    try {
      const response = await fetch('/api/extract-text', {
        method: 'POST',
        body: formDataFile,
      });

      if (!response.ok) throw new Error('Failed to extract text');
      
      const { text } = await response.json();
      const parsed = await parseResume(text);
      
      setFormData(prev => ({
        ...prev,
        name: parsed.name || prev.name,
        technology: parsed.technology || prev.technology,
        experience: parsed.experience || prev.experience,
        resumeText: text
      }));
      toast.success('Resume uploaded and parsed successfully');
    } catch (error) {
      console.error(error);
      toast.error('Failed to parse resume file');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleParseResumeText = async (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    if (!text || text.length < 100) return;
    
    setIsParsing(true);
    try {
      const parsed = await parseResume(text);
      setFormData(prev => ({
        ...prev,
        name: parsed.name || prev.name,
        technology: parsed.technology || prev.technology,
        experience: parsed.experience || prev.experience,
        resumeText: text
      }));
      toast.success('Resume text parsed successfully');
    } catch (error) {
      toast.error('Failed to parse resume text');
    } finally {
      setIsParsing(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.technology) {
      toast.error('Please fill in required fields');
      return;
    }
    try {
      await addDoc(collection(db, 'candidates'), {
        ...formData,
        createdAt: serverTimestamp()
      });
      setFormData({ name: '', technology: '', teamLead: '', rmPerson: '', mentoringLead: '', experience: 0, resumeText: '' });
      setIsAdding(false);
      toast.success('Candidate added');
    } catch (error) {
      toast.error('Failed to add candidate');
    }
  };

  const deleteCandidate = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'candidates', id));
      toast.success('Candidate deleted');
    } catch (error) {
      toast.error('Failed to delete candidate');
    }
  };

  const getMasterOptions = (type: string) => masters.filter(m => m.type === type);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-indigo-800">Candidate Master</h2>
        <Dialog open={isAdding} onOpenChange={setIsAdding}>
          <DialogTrigger render={<Button className="gap-2" />}>
            <Plus className="w-4 h-4" />
            Add Candidate
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add New Candidate</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="col-span-2 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Upload className="w-4 h-4 text-blue-600" />
                      Upload Resume (PDF/DOCX)
                    </label>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-slate-200 rounded-lg p-4 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
                    >
                      <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-xs text-slate-500">Click to upload or drag and drop</p>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileUpload} 
                        className="hidden" 
                        accept=".pdf,.docx,.doc"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <FileSearch className="w-4 h-4 text-blue-600" />
                      Paste Resume Text
                    </label>
                    <textarea 
                      className="w-full h-[104px] p-3 text-xs border rounded-md font-mono"
                      placeholder="Paste resume text here..."
                      onChange={handleParseResumeText}
                    />
                  </div>
                </div>
                {isParsing && (
                  <div className="flex items-center justify-center gap-2 text-sm text-blue-600 bg-blue-50 py-2 rounded-md">
                    <Loader2 className="w-4 h-4 animate-spin" /> 
                    AI is analyzing the resume...
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Full Name *</label>
                <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Experience (Years) *</label>
                <Input type="number" value={formData.experience} onChange={e => setFormData({...formData, experience: Number(e.target.value)})} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Technology *</label>
                <Select value={formData.technology} onValueChange={v => setFormData({...formData, technology: v})}>
                  <SelectTrigger><SelectValue placeholder="Select Tech" /></SelectTrigger>
                  <SelectContent>
                    {getMasterOptions('technology').map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Team Lead</label>
                <Select value={formData.teamLead} onValueChange={v => setFormData({...formData, teamLead: v})}>
                  <SelectTrigger><SelectValue placeholder="Select Lead" /></SelectTrigger>
                  <SelectContent>
                    {getMasterOptions('team_lead').map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">RM Person</label>
                <Select value={formData.rmPerson} onValueChange={v => setFormData({...formData, rmPerson: v})}>
                  <SelectTrigger><SelectValue placeholder="Select RM" /></SelectTrigger>
                  <SelectContent>
                    {getMasterOptions('rm_person').map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Mentoring Lead</label>
                <Select value={formData.mentoringLead} onValueChange={v => setFormData({...formData, mentoringLead: v})}>
                  <SelectTrigger><SelectValue placeholder="Select Mentor" /></SelectTrigger>
                  <SelectContent>
                    {getMasterOptions('mentoring_lead').map(m => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 pt-4">
                <Button className="w-full" onClick={handleSubmit}>Save Candidate</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Technology</TableHead>
                <TableHead>Exp</TableHead>
                <TableHead>Team Lead</TableHead>
                <TableHead>RM Person</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {candidates.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.technology}</TableCell>
                  <TableCell>{c.experience}y</TableCell>
                  <TableCell>{c.teamLead}</TableCell>
                  <TableCell>{c.rmPerson}</TableCell>
                  <TableCell>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="text-slate-400 hover:text-red-600"
                      onClick={() => deleteCandidate(c.id)}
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
  );
}

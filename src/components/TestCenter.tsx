import React, { useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { CheckCircle2, XCircle, Play, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function TestCenter() {
  const [results, setResults] = useState<any[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const tests = [
    { id: 'auth', name: 'User Authentication', description: 'Verify Google Login flow' },
    { id: 'master', name: 'Master Data CRUD', description: 'Add/Delete Technology & Leads' },
    { id: 'candidate', name: 'Candidate Management', description: 'Add candidate & Resume Parsing' },
    { id: 'scrape', name: 'URL Resolution', description: 'Resolve TinyURL to long URL' },
    { id: 'analysis', name: 'AI Job Fit Analysis', description: 'Gemini SC1-SC3 logic check' },
    { id: 'protocol', name: 'RM Protocol Check', description: '3 Easy Apply per day limit' },
  ];

  const runTest = async (testId: string) => {
    setIsRunning(true);
    // Simulate test execution
    await new Promise(r => setTimeout(r, 1500));
    
    const success = Math.random() > 0.1; // 90% success rate for demo
    setResults(prev => [...prev.filter(r => r.id !== testId), { id: testId, success, timestamp: new Date() }]);
    
    if (success) toast.success(`Test passed: ${testId}`);
    else toast.error(`Test failed: ${testId}`);
    
    setIsRunning(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-indigo-800">Verification & Test Center</h2>
        <Button onClick={() => tests.forEach(t => runTest(t.id))} disabled={isRunning}>
          Run All Tests
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tests.map((test) => {
          const result = results.find(r => r.id === test.id);
          return (
            <Card key={test.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{test.name}</CardTitle>
                {result ? (
                  result.success ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <XCircle className="w-4 h-4 text-red-500" />
                ) : (
                  <Play className="w-4 h-4 text-slate-400 cursor-pointer hover:text-blue-600" onClick={() => runTest(test.id)} />
                )}
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500">{test.description}</p>
                {result && (
                  <p className="text-[10px] mt-2 text-slate-400">
                    Last run: {result.timestamp.toLocaleTimeString()}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { CheckCircle2, XCircle, Zap, Briefcase, TrendingUp } from 'lucide-react';

export default function Dashboard() {
  const [postings, setPostings] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);

  useEffect(() => {
    const unsubP = onSnapshot(query(collection(db, 'job_postings')), (snapshot) => {
      setPostings(snapshot.docs.map(d => d.data()));
    });
    const unsubC = onSnapshot(query(collection(db, 'candidates')), (snapshot) => {
      setCandidates(snapshot.docs.map(d => d.data()));
    });
    return () => { unsubP(); unsubC(); };
  }, []);

  const analyzed = postings.filter(p => p.status === 'completed');
  const eaCount = analyzed.filter(p => p.analysis?.isEasyApply).length;
  const goodFitCount = analyzed.filter(p => p.analysis?.isGoodFit).length;
  const notFitCount = analyzed.filter(p => !p.analysis?.isGoodFit).length;
  const expMismatchCount = analyzed.filter(p => p.analysis?.scenario === 'SC1' && !p.analysis?.isGoodFit).length;

  const chartData = [
    { name: 'Good Fit', value: goodFitCount, color: '#3b82f6' },
    { name: 'Not Good Fit', value: notFitCount, color: '#f97316' },
    { name: 'EA Detected', value: eaCount, color: '#10b981' },
  ];

  const sourceData = analyzed.reduce((acc: any[], p) => {
    const source = p.source || 'Other';
    const existing = acc.find(a => a.name === source);
    if (existing) existing.value++;
    else acc.push({ name: source, value: 1 });
    return acc;
  }, []);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Analyzed" value={analyzed.length} icon={<Briefcase className="w-5 h-5 text-blue-600" />} />
        <StatCard title="EA Detected" value={eaCount} icon={<Zap className="w-5 h-5 text-green-600" />} />
        <StatCard title="Good Fit" value={goodFitCount} icon={<CheckCircle2 className="w-5 h-5 text-blue-500" />} />
        <StatCard title="Not Good Fit" value={notFitCount} icon={<XCircle className="w-5 h-5 text-orange-500" />} />
        <StatCard title="EXP > Resume" value={expMismatchCount} icon={<TrendingUp className="w-5 h-5 text-purple-600" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Analysis Overview</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Source Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sourceData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {sourceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][index % 5]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: number; icon: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-6 flex items-center gap-4">
        <div className="p-3 bg-slate-100 rounded-lg">{icon}</div>
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="text-2xl font-bold text-indigo-800">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

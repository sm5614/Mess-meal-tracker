/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  LogOut, 
  Utensils, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  ChefHat, 
  Clock,
  ChevronRight,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type Role = 'user' | 'admin';

interface User {
  id: number;
  name: string;
  role: Role;
}

interface MealData {
  breakfast: number;
  lunch: number;
  dinner: number;
  locked: number;
  requestStatus: 'pending' | 'approved' | null;
}

interface AdminStats {
  membersStats: { 
    id: number; 
    name: string; 
    today_meal: number; 
    total_meals: number;
    rent: number;
    bazaar_cost: number;
  }[];
  todayMeals: { breakfast: number; lunch: number; dinner: number };
  pendingRequests: { id: number; user_id: number; name: string; date: string }[];
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // User State
  const [mealData, setMealData] = useState<MealData | null>(null);
  const [selectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Admin State
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    if (user) {
      if (user.role === 'user') {
        fetchMealData();
      } else {
        fetchAdminStats();
      }
    }
  }, [user]);

  const fetchMealData = async () => {
    if (!user) return;
    const res = await fetch(`/api/meals/${user.id}/${selectedDate}`);
    const data = await res.json();
    setMealData(data);
  };

  const fetchAdminStats = async () => {
    const res = await fetch('/api/admin/dashboard');
    const data = await res.json();
    setAdminStats(data);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: loginName, password }),
      });
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
      } else {
        setError('Invalid name or password');
      }
    } catch (err) {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  };

  const handleMealSubmit = async () => {
    if (!user || !mealData) return;
    setLoading(true);
    await fetch('/api/meals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        date: selectedDate,
        breakfast: mealData.breakfast,
        lunch: mealData.lunch,
        dinner: mealData.dinner,
      }),
    });
    await fetchMealData();
    setLoading(false);
  };

  const handleRequestChange = async () => {
    if (!user) return;
    setLoading(true);
    await fetch('/api/change-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, date: selectedDate }),
    });
    await fetchMealData();
    setLoading(false);
  };

  const handleApproveRequest = async (requestId: number) => {
    try {
      const res = await fetch('/api/admin/approve-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId }),
      });
      if (res.ok) {
        setToast({ message: 'Request approved successfully!', type: 'success' });
        fetchAdminStats();
      } else {
        setToast({ message: 'Failed to approve request', type: 'error' });
      }
    } catch (err) {
      setToast({ message: 'Connection error', type: 'error' });
    }
  };

  const handleUpdateFinance = async (userId: number, rent: number, bazaar_cost: number) => {
    try {
      const res = await fetch('/api/admin/update-finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, rent, bazaar_cost }),
      });
      if (res.ok) {
        setToast({ message: 'Finance updated!', type: 'success' });
        fetchAdminStats();
      }
    } catch (err) {
      setToast({ message: 'Failed to update finance', type: 'error' });
    }
  };

  const handleResetData = async () => {
    const adminPassword = prompt('Please enter Admin Password to reset all data (Default: admin123):');
    if (!adminPassword) return;

    if (!confirm('Are you sure you want to reset ALL meal and financial data? This cannot be undone.')) return;

    try {
      const res = await fetch('/api/admin/reset-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      if (res.ok) {
        setToast({ message: 'All data has been reset!', type: 'success' });
        fetchAdminStats();
      } else {
        const errorData = await res.json();
        setToast({ message: errorData.error || 'Reset failed', type: 'error' });
      }
    } catch (err) {
      setToast({ message: 'Connection error', type: 'error' });
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card w-full max-w-md p-8"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mb-4">
              <Utensils className="w-8 h-8 text-indigo-600" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Mess Manager</h1>
            <p className="text-slate-500">Sign in to manage your meals</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
              <input 
                type="text" 
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
                className="input-field"
                placeholder="Enter your name"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="••••••••"
                required
              />
            </div>
            {error && (
              <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 p-3 rounded-xl">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}
            <button 
              type="submit" 
              disabled={loading}
              className="btn-primary w-full py-3 flex items-center justify-center gap-2"
            >
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Sign In'}
            </button>
          </form>
          
          <div className="mt-6 text-center text-xs text-slate-400">
            Default password is "1234" for members and "admin123" for Admin.
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Utensils className="w-6 h-6 text-indigo-600" />
            <span className="font-bold text-lg hidden sm:inline">Mess Manager</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end">
              <span className="text-sm font-medium text-slate-900">{user.name}</span>
              <span className="text-xs text-slate-500 capitalize">{user.role}</span>
            </div>
            <button 
              onClick={() => setUser(null)}
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {user.role === 'user' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Meal Selection */}
            <div className="lg:col-span-2 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-600" />
                  Today's Meals
                </h2>
                <span className="text-sm text-slate-500 font-medium">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </span>
              </div>

              <div className="card p-6">
                <div className="space-y-6">
                  {[
                    { key: 'breakfast', label: 'Breakfast', icon: '☕', weight: 0.5 },
                    { key: 'lunch', label: 'Lunch', icon: '🍱', weight: 1.0 },
                    { key: 'dinner', label: 'Dinner', icon: '🍲', weight: 1.0 },
                  ].map((meal) => (
                    <div key={meal.key} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-4">
                        <span className="text-2xl">{meal.icon}</span>
                        <div>
                          <p className="font-semibold text-slate-900">{meal.label}</p>
                          <p className="text-xs text-slate-500">Weight: {meal.weight}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          disabled={mealData?.locked === 1}
                          onClick={() => setMealData(prev => prev ? ({ ...prev, [meal.key]: prev[meal.key as keyof MealData] === 1 ? 0 : 1 }) : null)}
                          className={`w-12 h-6 rounded-full transition-colors relative ${
                            mealData?.[meal.key as keyof MealData] === 1 ? 'bg-indigo-600' : 'bg-slate-300'
                          } ${mealData?.locked === 1 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                            mealData?.[meal.key as keyof MealData] === 1 ? 'left-7' : 'left-1'
                          }`} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Total Count</p>
                    <p className="text-2xl font-bold text-indigo-600">
                      {mealData ? (mealData.breakfast * 0.5 + mealData.lunch + mealData.dinner).toFixed(1) : '0.0'}
                    </p>
                  </div>
                  {mealData?.locked === 0 ? (
                    <button 
                      onClick={handleMealSubmit}
                      disabled={loading}
                      className="btn-primary px-8"
                    >
                      {loading ? 'Saving...' : 'Submit Meals'}
                    </button>
                  ) : (
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center gap-2 text-green-600 font-medium text-sm">
                        <CheckCircle2 className="w-4 h-4" />
                        Selection Locked
                      </div>
                      {mealData?.requestStatus === 'pending' ? (
                        <span className="text-xs text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-100">
                          Change Request Pending
                        </span>
                      ) : (
                        <button 
                          onClick={handleRequestChange}
                          className="text-xs text-indigo-600 hover:underline font-medium"
                        >
                          Request to Change
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Status Sidebar */}
            <div className="space-y-6">
              <h2 className="text-xl font-bold">Status</h2>
              <div className="card p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${mealData?.locked ? 'bg-green-100 text-green-600' : 'bg-amber-100 text-amber-600'}`}>
                    {mealData?.locked ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{mealData?.locked ? 'Completed' : 'Action Required'}</p>
                    <p className="text-xs text-slate-500">{mealData?.locked ? 'Your meals are set' : 'Please select your meals'}</p>
                  </div>
                </div>
                <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                  <p className="text-xs text-indigo-700 font-medium mb-1">Notice</p>
                  <p className="text-xs text-indigo-600/80 leading-relaxed">
                    Meal selections are locked once submitted. If you need to make changes, please use the request button to notify the admin.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Admin Header Stats */}
            <div className="grid grid-cols-1 md:grid-cols-1 gap-6">
              <div className="card p-6 flex items-center justify-between relative">
                <div className="flex items-center gap-4">
                  {adminStats && adminStats.pendingRequests.length > 0 && (
                    <motion.div 
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute top-3 left-14 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-pulse"
                    />
                  )}
                  <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Pending Requests</p>
                    <p className="text-2xl font-bold">{adminStats?.pendingRequests.length || 0}</p>
                  </div>
                </div>
                <button 
                  onClick={handleResetData}
                  className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl border border-red-100 transition-colors text-sm font-medium"
                >
                  <Trash2 className="w-4 h-4" />
                  Reset All Data
                </button>
              </div>
            </div>

            <div className="space-y-8">
              {/* Financial Table */}
              <div className="space-y-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  Financial Overview
                </h2>
                <div className="card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/50">
                          <th className="px-4 py-3 font-semibold text-slate-600">নাম</th>
                          <th className="px-4 py-3 font-semibold text-slate-600">
                            ({new Date().toLocaleDateString('bn-BD')})
                          </th>
                          <th className="px-4 py-3 font-semibold text-slate-600">মোট মিল</th>
                          <th className="px-4 py-3 font-semibold text-slate-600">মিল রেট</th>
                          <th className="px-4 py-3 font-semibold text-slate-600">খাওয়া খরচ</th>
                          <th className="px-4 py-3 font-semibold text-slate-600">ভাড়া</th>
                          <th className="px-4 py-3 font-semibold text-slate-600">বাজার খরচ</th>
                          <th className="px-4 py-3 font-semibold text-slate-600">সর্বশেষ হিসাব</th>
                          <th className="px-4 py-3 font-semibold text-slate-600 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(() => {
                          const grandTotalMeals = adminStats?.membersStats.reduce((acc, m) => acc + m.total_meals, 0) || 0;
                          const grandTotalBazaar = adminStats?.membersStats.reduce((acc, m) => acc + m.bazaar_cost, 0) || 0;
                          const mealRate = grandTotalMeals > 0 ? grandTotalBazaar / grandTotalMeals : 0;

                          return (
                            <>
                              {adminStats?.membersStats.map((member) => {
                                const eatingCost = member.total_meals * mealRate;
                                const finalBalance = (member.rent + eatingCost) - member.bazaar_cost;

                                return (
                                  <tr key={member.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="px-4 py-3 font-medium text-slate-900">{member.name}</td>
                                    <td className="px-4 py-3">{member.today_meal.toFixed(1)}</td>
                                    <td className="px-4 py-3 font-semibold">{member.total_meals.toFixed(1)}</td>
                                    <td className="px-4 py-3 text-slate-500">{mealRate.toFixed(2)}</td>
                                    <td className="px-4 py-3 text-indigo-600 font-medium">{eatingCost.toFixed(2)}</td>
                                    <td className="px-4 py-3">
                                      <input 
                                        type="number" 
                                        defaultValue={member.rent}
                                        onBlur={(e) => handleUpdateFinance(member.id, parseFloat(e.target.value) || 0, member.bazaar_cost)}
                                        className="w-20 px-2 py-1 border rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                                      />
                                    </td>
                                    <td className="px-4 py-3">
                                      <input 
                                        type="number" 
                                        defaultValue={member.bazaar_cost}
                                        onBlur={(e) => handleUpdateFinance(member.id, member.rent, parseFloat(e.target.value) || 0)}
                                        className="w-20 px-2 py-1 border rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                                      />
                                    </td>
                                    <td className={`px-4 py-3 font-bold ${finalBalance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                      {finalBalance.toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <button className="text-slate-400 hover:text-indigo-600">
                                        <ChevronRight className="w-4 h-4" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                              <tr className="bg-slate-50 font-bold border-t-2 border-slate-200">
                                <td className="px-4 py-3">Grand Total</td>
                                <td className="px-4 py-3">-</td>
                                <td className="px-4 py-3 text-indigo-600">{grandTotalMeals.toFixed(1)}</td>
                                <td className="px-4 py-3">-</td>
                                <td className="px-4 py-3">-</td>
                                <td className="px-4 py-3">-</td>
                                <td className="px-4 py-3 text-amber-600">{grandTotalBazaar.toFixed(2)}</td>
                                <td className="px-4 py-3">-</td>
                                <td className="px-4 py-3"></td>
                              </tr>
                            </>
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Cooking List */}
                <div className="space-y-4">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <ChefHat className="w-5 h-5 text-indigo-600" />
                    Cooking List (Today)
                  </h2>
                  <div className="card p-6 space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Breakfast (0.5)</span>
                      <span className="font-bold">{adminStats?.todayMeals.breakfast || 0}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Lunch (1.0)</span>
                      <span className="font-bold">{adminStats?.todayMeals.lunch || 0}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Dinner (1.0)</span>
                      <span className="font-bold">{adminStats?.todayMeals.dinner || 0}</span>
                    </div>
                  </div>
                </div>

                {/* Change Requests */}
                <div className="space-y-4">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-amber-600" />
                    Change Requests
                  </h2>
                  <div className="space-y-3">
                    <AnimatePresence mode="popLayout">
                      {adminStats?.pendingRequests.length === 0 ? (
                        <div className="text-center py-8 text-slate-400 text-sm bg-white rounded-2xl border border-slate-100">
                          No pending requests
                        </div>
                      ) : (
                        adminStats?.pendingRequests.map((req) => (
                          <motion.div 
                            key={req.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="card p-4 flex items-center justify-between"
                          >
                            <div>
                              <p className="font-semibold text-sm">{req.name}</p>
                              <p className="text-xs text-slate-500">{req.date}</p>
                            </div>
                            <button 
                              onClick={() => handleApproveRequest(req.id)}
                              className="text-xs font-bold text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 transition-colors"
                            >
                              Approve
                            </button>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className={`fixed bottom-8 left-1/2 z-50 px-6 py-3 rounded-2xl shadow-lg border flex items-center gap-3 ${
              toast.type === 'success' 
                ? 'bg-emerald-50 border-emerald-100 text-emerald-700' 
                : 'bg-red-50 border-red-100 text-red-700'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="font-medium">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useEffect, useState } from 'react';
import api from '../utils/api';
import { Users, BookOpen, Languages, ListTree, HelpCircle, FileText } from 'lucide-react';
import LabPcLayout from '../components/LabPcLayout';

const Dashboard = () => {
    const [stats, setStats] = useState({
        totalStudents: 0,
        totalCourses: 0,
        totalLanguages: 0,
        totalTopics: 0,
        totalQuestions: 0,
        totalWorkbooks: 0
    });

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const { data } = await api.get('/dashboard/stats');
                setStats(data);
            } catch (error) {
                console.error('Error fetching stats:', error);
            }
        };
        fetchStats();
    }, []);

    const statCards = [
        { label: 'Total Students', value: stats.totalStudents, icon: Users, color: 'bg-blue-500' },
        { label: 'Total Courses', value: stats.totalCourses, icon: BookOpen, color: 'bg-green-500' },
        { label: 'Total Languages', value: stats.totalLanguages, icon: Languages, color: 'bg-yellow-500' },
        { label: 'Total Topics', value: stats.totalTopics, icon: ListTree, color: 'bg-purple-500' },
        { label: 'Total Questions', value: stats.totalQuestions, icon: HelpCircle, color: 'bg-red-500' },
        { label: 'Total Workbooks', value: stats.totalWorkbooks, icon: FileText, color: 'bg-indigo-500' },
    ];

    return (
        <div className="space-y-5 pb-4">
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Dashboard Overview</h1>
                <p className="text-gray-500 mt-0.5 text-sm">Quick summary of your workbook system performance.</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {statCards.map((card, index) => (
                    <div key={index} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-3.5 sm:p-4 flex items-center hover:shadow-md transition-all group">
                        <div className={`p-2.5 sm:p-3 rounded-xl ${card.color} text-white mr-3 shadow-md shadow-${card.color.split('-')[1]}-100 transition-transform group-hover:scale-105 shrink-0`}>
                            <card.icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider truncate">{card.label}</p>
                            <p className="text-lg sm:text-xl font-bold text-gray-900 mt-0.5">{card.value.toLocaleString()}</p>
                        </div>
                    </div>
                ))}
            </div>

            <LabPcLayout />
        </div>
    );
};

export default Dashboard;

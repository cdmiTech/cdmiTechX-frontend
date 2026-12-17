import { useState, useContext, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { signInWithGoogle, auth } from '../utils/firebase';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import api from '../utils/api';
import AuthContext from '../context/AuthContext';
import { toast } from 'react-toastify';
import { User, Lock, ArrowRight } from 'lucide-react';
import logo from './logoX.png'
const decodeJWT = (token) => {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    } catch (e) {
        console.error('Failed to decode JWT:', e);
        return null;
    }
};

const Login = () => {
    const [formData, setFormData] = useState({ identifier: '', password: '' });
    const [googleEmail, setGoogleEmail] = useState('');
    const [showEmailInput, setShowEmailInput] = useState(false);
    const { login, googleLogin } = useContext(AuthContext);
    const navigate = useNavigate();
    const location = useLocation();
    const [error, setError] = useState(location.state?.message || '');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [firebaseAvailability, setFirebaseAvailability] = useState(null);

    const isStaffPath = location.pathname === '/login-staff';

    const fetchFirebaseAvailability = async () => {
        try {
            const { data } = await api.get('/auth/firebase-availability');
            setFirebaseAvailability(data);
            return data;
        } catch (err) {
            console.warn('[Login] Could not check Firebase availability:', err);
            return null;
        }
    };

    useEffect(() => {
        if (isStaffPath) return;
        fetchFirebaseAvailability();

        const handleFocus = () => {
            fetchFirebaseAvailability();
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [isStaffPath]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);
        try {
            const isEmail = formData.identifier.includes('@');
            const payload = isEmail
                ? { email: formData.identifier, password: formData.password }
                : { username: formData.identifier, password: formData.password };

            const data = await login(payload);

            if (data.status === 'Pending') {
                toast.info('Login successful! Waiting for faculty approval.');
                navigate('/waiting-approval');
                return;
            }

            toast.success('Login successful!');
            navigate(data.role === 'faculty' ? '/dashboard' : '/announcements');
        } catch (err) {
            const errorMessage = err.response?.data?.message || 'Login failed';
            setError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleNewUserGoogleLogin = async () => {
        try {
            setIsSubmitting(true);
            setError('');

            // Use pre-fetched availability when available so popup opens within user gesture
            const availability = firebaseAvailability || (await fetchFirebaseAvailability());

            if (availability?.allFull) {
                const fullMsg = 'All Firebase authentication slots are currently full. Please contact administrator.';
                setError(fullMsg);
                toast.error(fullMsg);
                setIsSubmitting(false);
                return;
            }

            let projectToUse = availability?.project || 1;
            let finalResult;

            try {
                console.log(`[Login] New user routing to Firebase-${projectToUse}`);
                finalResult = await signInWithGoogle(projectToUse);
            } catch (err1) {
                const isUserCancelled = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err1?.code);
                if (!isUserCancelled && projectToUse === 1 && availability?.firebase2Available) {
                    console.warn('[Login] Firebase-1 sign-in failed, trying Firebase-2 fallback:', err1);
                    projectToUse = 2;
                    finalResult = await signInWithGoogle(2);
                } else {
                    throw err1;
                }
            }

            localStorage.setItem('firebase_project_association', projectToUse.toString());
            await processGoogleLoginResult(finalResult, projectToUse);
            fetchFirebaseAvailability();
        } catch (err) {
            console.error('[Login] New User Google login failed:', err);
            const errorMessage = err.response?.data?.message || err.message || 'Google Login failed';
            setError(errorMessage);
            toast.error(errorMessage);
            setIsSubmitting(false);
        }
    };

    const handleExistingUserGoogleLogin = async () => {
        if (!googleEmail || !googleEmail.includes('@')) {
            toast.error("Please enter your Gmail address first.");
            return;
        }

        try {
            setIsSubmitting(true);
            setError('');

            let finalResult;
            let projectToUse = firebaseAvailability?.project || 1;

            try {
                const response = await api.post('/auth/check-email', { email: googleEmail });
                if (response.data.exists && response.data.firebaseProject) {
                    projectToUse = response.data.firebaseProject;
                    console.log(`[Login] User found. Routing to Firebase-${projectToUse}`);
                } else if (response.data.allFull) {
                    const fullMsg = 'All Firebase authentication slots are currently full. Please contact administrator.';
                    setError(fullMsg);
                    toast.error(fullMsg);
                    setIsSubmitting(false);
                    return;
                } else {
                    projectToUse = response.data.availableProject || firebaseAvailability?.project || 1;
                    console.log(`[Login] New user. Routing to Firebase-${projectToUse}`);
                }
            } catch (checkErr) {
                console.warn('[Login] Error checking email, using fallback Firebase project:', projectToUse, checkErr);
            }

            try {
                finalResult = await signInWithGoogle(projectToUse, googleEmail);
                localStorage.setItem('firebase_project_association', projectToUse.toString());
            } catch (err1) {
                console.error(`[Login] Firebase-${projectToUse} failed:`, err1);
                throw err1;
            }

            await processGoogleLoginResult(finalResult, projectToUse);
        } catch (err) {
            console.error('Google Login Error:', err);
            const errorMessage = err.response?.data?.message || err.message || 'Google Login failed';
            setError(errorMessage);
            toast.error(errorMessage);
            setIsSubmitting(false);
        }
    };

    const processGoogleLoginResult = async (finalResult, projectToUse) => {
        try {
            // ─── STEP 2: Send token to backend and login ──────────────────────────────
            const idToken = await finalResult.user.getIdToken();
            const credential = GoogleAuthProvider.credentialFromResult(finalResult);
            // Both Firebase-1 and Firebase-2 now have gmail.send scope
            const googleAccessToken = credential?.accessToken;

            const data = await googleLogin(idToken, googleAccessToken);

            if (data.status === 'requires_registration') {
                toast.info('Welcome! Please complete your profile to register.');
                navigate('/register-google', {
                    state: {
                        email: data.email,
                        name: data.name,
                        googleId: data.googleId,
                        googleAccessToken: googleAccessToken
                    }
                });
            } else if (data.status === 'Pending') {
                navigate('/waiting-approval');
            } else {
                toast.success('Login successful!');
                navigate(data.role === 'faculty' ? '/dashboard' : '/announcements');
            }
        } catch (err) {
            console.error('Google Login Error:', err);
            const errorMessage = err.response?.data?.message || err.message || 'Google Login failed';
            setError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
            <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-xl shadow-indigo-100/50 p-10 sm:p-12 border border-gray-100 transform transition-all animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="text-center mb-10">

                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-6 group transition-all duration-500 hover:scale-110">
                        <img src={logo} alt="" />
                    </div>
                    <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 mb-2">
                        Cdmi <span className="text-indigo-600">TechX</span>
                    </h1>

                </div>

                {error && (
                    <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl mb-8 text-sm font-medium border border-rose-100 flex items-center gap-3">
                        <div className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 shadow-sm"></div>
                        {error}
                    </div>
                )}

                {isStaffPath ? (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Username or Email</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="w-4 h-4 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    className="w-full pl-11 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all text-gray-900 text-sm"
                                    placeholder="Enter your credentials"
                                    value={formData.identifier}
                                    onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                                    required
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Password</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="w-4 h-4 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="password"
                                    className="w-full pl-11 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all text-gray-900 text-sm"
                                    placeholder="••••••••"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="group relative w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all active:scale-[0.98] disabled:opacity-50 mt-4 shadow-lg shadow-indigo-100"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-2">
                                {isSubmitting ? 'Verifying...' : 'Sign In'}
                                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </span>
                        </button>
                    </form>
                ) : (
                    <div className="space-y-6">
                        {!showEmailInput ? (
                            <div className="space-y-4 animate-in fade-in duration-300">
                                <p className="text-center font-medium text-gray-600 mb-6 px-4">
                                    Welcome to CDMI TechX! Please select an option to get started:
                                </p>
                                
                                <button
                                    type="button"
                                    onClick={handleNewUserGoogleLogin}
                                    disabled={isSubmitting}
                                    className="group relative w-full flex items-center justify-center gap-4 py-4 bg-indigo-600 border border-transparent rounded-2xl font-bold text-white hover:bg-indigo-700 transition-all active:scale-[0.98] disabled:opacity-50 shadow-md"
                                >
                                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6 bg-white rounded-full p-1 group-hover:scale-110 transition-transform" />
                                    <span>{isSubmitting ? 'One moment...' : 'Create New Account'}</span>
                                </button>
                                
                                <button 
                                    type="button"
                                    onClick={() => setShowEmailInput(true)}
                                    className="group relative w-full flex items-center justify-center gap-4 py-4 bg-white border border-gray-200 rounded-2xl font-bold text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all active:scale-[0.98] shadow-sm"
                                >
                                    Already have an account?
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Your Google Email</label>
                                    <input
                                        type="email"
                                        className="w-full px-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all text-gray-900 text-sm"
                                        placeholder="student@gmail.com"
                                        value={googleEmail}
                                        onChange={(e) => setGoogleEmail(e.target.value)}
                                        required
                                    />
                                </div>

                                <button
                                    type="button"
                                    onClick={handleExistingUserGoogleLogin}
                                    disabled={isSubmitting || !googleEmail.includes('@')}
                                    className="group relative w-full flex items-center justify-center gap-4 py-4 bg-indigo-600 border border-transparent rounded-2xl font-bold text-white hover:bg-indigo-700 transition-all active:scale-[0.98] disabled:opacity-50 shadow-md"
                                >
                                    <span>{isSubmitting ? 'Verifying...' : 'Continue'}</span>
                                </button>

                                <div className="text-center mt-6">
                                    <button 
                                        type="button"
                                        onClick={() => setShowEmailInput(false)}
                                        className="text-sm text-gray-500 hover:text-gray-700 font-medium hover:underline transition-all"
                                    >
                                        Back
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-4 pt-4">
                            <div className="h-px bg-gray-100 flex-grow"></div>
                            <span className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Student Portal</span>
                            <div className="h-px bg-gray-100 flex-grow"></div>
                        </div>

                        <p className="text-center text-xs text-gray-500 leading-relaxed px-4">
                            New users will automatically be redirected to complete their registration.
                        </p>
                    </div>
                )}
            
            {/* Footer Links */}
            
            </div>
        </div>
    );
};

export default Login;

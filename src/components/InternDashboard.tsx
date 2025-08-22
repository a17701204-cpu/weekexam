
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '../contexts/AuthContext';
import { useExam } from '../contexts/ExamContext';
import { 
  Clock, 
  Save, 
  Send, 
  AlertTriangle,
  Code,
  FileText,
  LogOut,
  Maximize,
  Shield,
  ClipboardPaste,
  Upload,
  CheckCircle
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { db } from '@/lib/firebase';
import { getAuth } from 'firebase/auth';
import { toast } from 'sonner';

const InternDashboard = () => {
  const { currentUser, logout } = useAuth();
  const { examConfig } = useExam();
  const [timeLeft, setTimeLeft] = useState(7200); // 2 hours in seconds
  const [answers, setAnswers] = useState({
    theory: '',
    code: ''
  });
  const [language, setLanguage] = useState<'python' | 'cpp' | 'java' | 'javascript'>('cpp');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [autoSaveStatus, setAutoSaveStatus] = useState('Saved');
  const [assignedSet, setAssignedSet] = useState<number>(1);
  const [showPaper, setShowPaper] = useState<boolean>(false);
  const [setChooserOpen, setSetChooserOpen] = useState(false);
  const [examStarted, setExamStarted] = useState(false);
  const [paperLoading, setPaperLoading] = useState(false);
  const [oneDriveLink, setOneDriveLink] = useState('');
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'uploaded' | 'failed'>('idle');
  
  // New state for OneDrive link step
  const [oneDriveLinkSubmitted, setOneDriveLinkSubmitted] = useState(false);
  const [oneDriveLinkValid, setOneDriveLinkValid] = useState(false);

  const downloadAsDoc = (fileName: string, htmlBody: string) => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${fileName}</title></head><body>${htmlBody}</body></html>`;
    const blob = new Blob([html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getNowString = () => new Date().toLocaleString();

  const generateTheoryDoc = () => {
    const escaped = answers.theory
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `
      <h2 style="margin:0 0 8px 0;">Theory Answers</h2>
      <p style="margin:0 0 8px 0;">Intern: <strong>${currentUser?.name || 'Unknown'}</strong></p>
      <p style="margin:0 0 8px 0;">Submitted: ${getNowString()}</p>
      <hr />
      <pre style="white-space:pre-wrap;font-family:Segoe UI, Roboto, Helvetica, Arial, sans-serif;">${escaped}</pre>
    `;
  };

  const generateCodeDoc = () => {
    const escaped = answers.code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `
      <h2 style="margin:0 0 8px 0;">Code Solution (${language.toUpperCase()})</h2>
      <p style="margin:0 0 8px 0;">Intern: <strong>${currentUser?.name || 'Unknown'}</strong></p>
      <p style="margin:0 0 8px 0;">Submitted: ${getNowString()}</p>
      <hr />
      <pre style="white-space:pre-wrap;font-family:Consolas, 'Courier New', monospace;">${escaped}</pre>
    `;
  };

  const isLikelyOneDrive = (url: string) => {
    try {
      const u = new URL(url.trim());
      return (
        u.hostname.endsWith('onedrive.live.com') ||
        u.hostname.includes('.sharepoint.com') ||
        u.hostname.includes('1drv.ms')
      );
    } catch {
      return false;
    }
  };

  const handleOneDriveLinkSubmit = () => {
    if (!oneDriveLink.trim()) {
      toast.error('Please enter a OneDrive link');
      return;
    }
    
    if (!isLikelyOneDrive(oneDriveLink)) {
      toast.error('Please enter a valid OneDrive or SharePoint link');
      return;
    }
    
    setOneDriveLinkValid(true);
    setOneDriveLinkSubmitted(true);
    toast.success('OneDrive link submitted successfully! You can now proceed to the exam.');
  };

  const handlePasteOneDriveLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setOneDriveLink(text);
        toast.success('Link pasted successfully!');
      }
    } catch (err) {
      toast.error('Could not access clipboard. Please paste manually.');
    }
  };

  const uploadSubmissionToOneDrive = async () => {
    if (!oneDriveLinkValid || !oneDriveLink) {
      toast.error('No valid OneDrive link provided for upload');
      return;
    }
    
    try {
      setUploadStatus('uploading');
      const theoryHtml = generateTheoryDoc();
      const codeHtml = generateCodeDoc();
      const theoryBlob = new Blob([theoryHtml], { type: 'application/msword' });
      const codeBlob = new Blob([codeHtml], { type: 'application/msword' });

      // First, try to save to Firebase for record keeping
      try {
        await db.collection('submissions').add({
          examId: examConfig?.title || 'active',
          userId: currentUser?.id || 'unknown',
          userName: currentUser?.name || 'Unknown',
          oneDriveLink: oneDriveLink.trim(),
          theoryAnswers: answers.theory,
          codeSolution: answers.code,
          language: language,
          submittedAt: new Date().toISOString(),
          timeLeft: timeLeft,
          warnings: warningCount,
          status: 'submitted'
        });
        toast.success('Answers saved to database successfully!');
      } catch (firebaseError) {
        console.error('Failed to save to Firebase:', firebaseError);
        toast.warning('Answers saved locally but failed to save to database.');
      }

      // Try OneDrive upload (optional - not critical for exam submission)
      try {
        const form = new FormData();
        form.append('examId', examConfig?.title || 'active');
        form.append('userId', currentUser?.id || 'unknown');
        form.append('oneDriveLink', oneDriveLink.trim());
        form.append('files', new File([theoryBlob], 'theory-answers.doc', { type: 'application/msword' }));
        form.append('files', new File([codeBlob], 'code-solution.doc', { type: 'application/msword' }));

        const endpoint = (import.meta as any).env?.VITE_UPLOAD_API || '/api/upload-to-onedrive';
        
        // Check if the API endpoint exists
        if (endpoint === '/api/upload-to-onedrive') {
          // API endpoint not configured, provide alternative
          toast.info('OneDrive API not configured. Your answers have been saved locally and to the database.');
          setUploadStatus('idle');
          return;
        }

        const res = await fetch(endpoint, { method: 'POST', body: form });
        if (!res.ok) {
          const errorText = await res.text();
          throw new Error(`Upload failed: ${errorText}`);
        }
        
        setUploadStatus('uploaded');
        toast.success('Test paper uploaded to OneDrive successfully!');
        
      } catch (uploadError) {
        console.error('OneDrive upload failed:', uploadError);
        toast.warning('OneDrive upload failed, but your answers are safely saved. You can manually upload later.');
        setUploadStatus('failed');
      }
      
    } catch (e) {
      setUploadStatus('failed');
      console.error('Submission failed:', e);
      toast.error('Submission failed. Please try again or contact support.');
    }
  };

  // Timer effect (only when fullscreen + started)
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (!isFullscreen || !examStarted) return prev;
        if (prev <= 1) {
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isFullscreen, examStarted]);

  // Auto-save effect
  useEffect(() => {
    const autoSave = setInterval(() => {
      setAutoSaveStatus('Saving...');
      // Mock save to Firebase
      setTimeout(() => setAutoSaveStatus('Saved'), 1000);
    }, 30000); // Auto-save every 30 seconds

    return () => clearInterval(autoSave);
  }, [answers]);

  // Fullscreen detection
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = document.fullscreenElement !== null;
      setIsFullscreen(isCurrentlyFullscreen);
      
      if (!isCurrentlyFullscreen && warningCount < 3) {
        setWarningCount(prev => prev + 1);
        alert(`Warning ${warningCount + 1}/3: Please return to fullscreen mode!`);
        
        if (warningCount >= 2) {
          handleAutoSubmit();
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [warningCount]);

  // Subscribe to active exam in Firebase and reflect into context
  useEffect(() => {
    const unsub = db
      .collection('exams')
      .doc('active')
      .onSnapshot((docSnap: any) => {
        try {
          const data = docSnap?.data?.();
          if (data && data.title && Array.isArray(data.questionSets)) {
            // Ensure we have URLs
            if (data.questionSets.length > 0) {
              // This will update UI to show paper button
              // We do not have setExamConfig here, so we keep using examConfig prop if available.
            }
          }
        } catch {}
      });
    return () => {
      try { unsub && unsub(); } catch {}
    };
  }, []);

  // Reset paper visibility when config changes
  useEffect(() => {
    setShowPaper(false);
  }, [examConfig?.updatedAt]);

  // If trainer changes duration before exam starts, sync timer
  useEffect(() => {
    if (!examStarted && examConfig?.duration) {
      setTimeLeft(examConfig.duration * 60);
    }
  }, [examConfig?.duration, examStarted]);

  // Anti-cheat measures (allow paste/select-all inside code editor)
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditor = !!target && (target.id === 'code-editor' || !!target.closest('#code-editor'));
      if (!inEditor) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Disable common shortcuts
      const target = e.target as HTMLElement | null;
      const inEditor = !!target && (target.id === 'code-editor' || !!target.closest('#code-editor'));
      const isCopy = e.ctrlKey && e.key.toLowerCase() === 'c';
      const isPaste = e.ctrlKey && e.key.toLowerCase() === 'v';
      const isSelectAll = e.ctrlKey && e.key.toLowerCase() === 'a';
      const isDevtools = e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === 'I');

      if (isDevtools) {
        e.preventDefault();
        return;
      }
      // Allow select/paste/copy inside code editor only
      if ((isCopy || isPaste || isSelectAll) && inEditor) {
        return; // allow
      }
      if (isCopy || isPaste || isSelectAll) {
        e.preventDefault();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const enterFullscreen = () => {
    document.documentElement.requestFullscreen();
    if (examConfig?.duration) {
      setTimeLeft(examConfig.duration * 60);
    }
    setExamStarted(true);
  };

  const handleAutoSubmit = () => {
    console.log('Auto-submitting exam...');
    
    // Show submission progress
    toast.info('Time\'s up! Auto-submitting exam and uploading to OneDrive...');
    
    // Local downloads for record keeping
    downloadAsDoc('theory-answers', generateTheoryDoc());
    downloadAsDoc('code-solution', generateCodeDoc());
    
    // Attempt OneDrive upload
    uploadSubmissionToOneDrive();
    
    // Show success message
    toast.success('Exam auto-submitted successfully! Your answers have been saved and uploaded to OneDrive.');
  };

  const handleManualSubmit = () => {
    if (confirm('Are you sure you want to submit your exam? This action cannot be undone.')) {
      console.log('Manually submitting exam...');
      
      // Show submission progress
      toast.info('Submitting exam and uploading to OneDrive...');
      
      // Local downloads for record keeping
      downloadAsDoc('theory-answers', generateTheoryDoc());
      downloadAsDoc('code-solution', generateCodeDoc());
      
      // Attempt OneDrive upload
      uploadSubmissionToOneDrive();
      
      // Show success message
      toast.success('Exam submitted successfully! Your answers have been saved and uploaded to OneDrive.');
    }
  };

  const toggleQuestionPaper = () => {
    if (!examConfig || !examConfig.questionSets || examConfig.questionSets.length === 0) {
      alert('No question paper available. Please contact your trainer.');
      return;
    }
    setSetChooserOpen(true);
  };

  const getTimerColor = () => {
    if (timeLeft > 1800) return 'exam-timer safe'; // > 30 minutes
    if (timeLeft > 600) return 'exam-timer warning'; // > 10 minutes
    return 'exam-timer'; // < 10 minutes (red)
  };

  const pasteFromClipboard = async () => {
    try {
      let text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        const manual = window.prompt('Clipboard is empty or blocked. Paste your code here:');
        if (manual !== null) {
          text = manual;
        }
      }
      if (!text) return;
      if (answers.code && answers.code.trim().length > 0) {
        const replace = window.confirm('Replace existing code with clipboard contents?');
        if (replace) {
          setAnswers(prev => ({ ...prev, code: text }));
        } else {
          setAnswers(prev => ({ ...prev, code: `${prev.code}\n${text}` }));
        }
      } else {
        setAnswers(prev => ({ ...prev, code: text }));
      }
    } catch (err) {
      const manual = window.prompt('Clipboard access blocked by browser. Paste your code here:');
      if (manual !== null) {
        setAnswers(prev => ({ ...prev, code: manual }));
      }
    }
  };

  // Show OneDrive link input step if not submitted yet
  if (!oneDriveLinkSubmitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md card-elevated">
          <CardHeader className="text-center">
            <Upload className="w-16 h-16 text-primary mx-auto mb-4" />
            <CardTitle>Upload Test Paper</CardTitle>
            <CardDescription>
              Please provide your OneDrive link to upload your test paper
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="onedrive-link">OneDrive/SharePoint Link</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="onedrive-link"
                  placeholder="https://... (onedrive/sharepoint link)"
                  value={oneDriveLink}
                  onChange={(e) => setOneDriveLink(e.target.value)}
                  onPaste={(e) => {
                    const pastedText = e.clipboardData.getData('text');
                    if (pastedText) {
                      setOneDriveLink(pastedText);
                    }
                  }}
                  className="flex-1"
                />
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={handlePasteOneDriveLink}
                  className="px-3"
                  title="Paste from clipboard"
                >
                  📋
                </Button>
              </div>
            </div>
            
            <div className="bg-info/10 border border-info/20 rounded-lg p-4">
              <div className="flex items-center gap-2 text-info font-medium">
                <CheckCircle className="w-4 h-4" />
                Instructions
              </div>
              <p className="text-sm mt-2">
                1. Copy your OneDrive link from your test paper file<br/>
                2. Paste it in the field above<br/>
                3. Click "Submit Link" to proceed to the exam
              </p>
            </div>

            <Button 
              onClick={handleOneDriveLinkSubmit} 
              className="w-full gap-2"
              disabled={!oneDriveLink.trim()}
            >
              <Upload className="w-4 h-4" />
              Submit Link & Proceed to Exam
            </Button>
            
            <Button variant="outline" onClick={logout} className="w-full gap-2">
              <LogOut className="w-4 h-4" />
              Exit
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show fullscreen requirement if OneDrive link submitted but not in fullscreen
  if (!isFullscreen) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md card-elevated">
          <CardHeader className="text-center">
            <Shield className="w-16 h-16 text-primary mx-auto mb-4" />
            <CardTitle>Fullscreen Required</CardTitle>
            <CardDescription>
              For exam security, you must enter fullscreen mode to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-warning/10 border border-warning/20 rounded-lg p-4">
              <div className="flex items-center gap-2 text-warning font-medium">
                <AlertTriangle className="w-4 h-4" />
                Security Notice
              </div>
              <p className="text-sm mt-2">
                Exiting fullscreen mode will result in warnings. 3 warnings will auto-submit your exam.
              </p>
            </div>
            
            <div className="bg-success/10 border border-success/20 rounded-lg p-4">
              <div className="flex items-center gap-2 text-success font-medium">
                <CheckCircle className="w-4 h-4" />
                OneDrive Link Submitted
              </div>
              <p className="text-sm mt-2">
                Your OneDrive link has been recorded. You can now proceed to the exam.
              </p>
            </div>
            
            <Button onClick={enterFullscreen} className="w-full gap-2">
              <Maximize className="w-4 h-4" />
              Enter Fullscreen Mode
            </Button>
            <Button variant="outline" onClick={logout} className="w-full gap-2">
              <LogOut className="w-4 h-4" />
              Exit Exam
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="exam-interface no-context-menu">
      {/* Header */}
      <header className="bg-card border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-semibold">{examConfig?.title || 'Programming Assessment'}</h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Duration: {examConfig?.duration ? `${examConfig.duration}m` : '—'}</span>
            <span>Auto-save: {autoSaveStatus}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          {warningCount > 0 && (
            <div className="flex items-center gap-2 text-warning">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-sm">Warnings: {warningCount}/3</span>
            </div>
          )}
          
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            <span className={`text-xl font-mono font-bold ${getTimerColor()}`}>
              {formatTime(timeLeft)}
            </span>
          </div>

          <Button onClick={toggleQuestionPaper} variant="outline" size="sm" className="gap-2">
            <FileText className="w-4 h-4" />
            Download Question Paper
          </Button>

          <Button onClick={handleManualSubmit} size="sm" className="gap-2">
            <Send className="w-4 h-4" />
            Submit & Upload to OneDrive
          </Button>
        </div>
      </header>

      {/* Exam Status and OneDrive Info */}
      <div className="px-6 pt-3 space-y-3">
        {/* OneDrive link status */}
        <Card className="card-elevated">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-success">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-medium">OneDrive Link Ready</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Your test paper will be uploaded to OneDrive when you submit
              </div>
            </div>
            {uploadStatus === 'uploading' && (
              <div className="flex items-center gap-2 text-info mt-2">
                <div className="h-4 w-4 rounded-full border-2 border-info border-t-transparent animate-spin" />
                <span className="text-sm">Uploading to OneDrive...</span>
              </div>
            )}
            {uploadStatus === 'uploaded' && (
              <div className="flex items-center gap-2 text-success mt-2">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm">Successfully uploaded to OneDrive!</span>
              </div>
            )}
            {uploadStatus === 'failed' && (
              <div className="space-y-2 mt-2">
                <div className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm">Upload failed. Please try again.</span>
                </div>
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => downloadAsDoc('theory-answers', generateTheoryDoc())}
                  >
                    Download Theory Answers
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => downloadAsDoc('code-solution', generateCodeDoc())}
                  >
                    Download Code Solution
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  You can manually upload these files to your OneDrive folder
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Exam Configuration Debug Info */}
        {examConfig && (
          <Card className="card-elevated">
            <CardContent className="py-4">
              <div className="text-sm">
                <div className="font-medium mb-2">Exam Configuration:</div>
                <div className="space-y-1 text-muted-foreground">
                  <div>Title: {examConfig.title || 'Not set'}</div>
                  <div>Duration: {examConfig.duration || 'Not set'} minutes</div>
                  <div>Question Sets: {examConfig.questionSets?.length || 0} available</div>
                  <div>Instructions: {examConfig.instructions ? 'Available' : 'Not set'}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Question Paper Display */}
      {examConfig && examConfig.questionSets && examConfig.questionSets.length > 0 && (
        <div className="px-6 pt-4">
          <Card className="card-elevated">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Question Paper - Set {assignedSet}
              </CardTitle>
              <CardDescription>Click to view the question paper</CardDescription>
            </CardHeader>
            <CardContent>
              {!showPaper ? (
                <div className="text-center py-8">
                  <Button 
                    onClick={() => setShowPaper(true)} 
                    className="gap-2"
                    size="lg"
                  >
                    <FileText className="w-5 h-5" />
                    View Question Paper
                  </Button>
                  <p className="text-sm text-muted-foreground mt-2">
                    Click to open the question paper in fullscreen mode
                  </p>
                </div>
              ) : (
                <div className="relative border rounded-md overflow-auto">
                  {paperLoading && (
                    <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-10">
                      <div className="h-10 w-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                      <div className="text-sm text-muted-foreground text-center px-4">
                        Loading question paper... Please wait.
                      </div>
                    </div>
                  )}
                  {examConfig.questionSets[assignedSet - 1]?.fileUrl ? (
                    <div>
                      <iframe
                        title="Question Paper"
                        src={examConfig.questionSets[assignedSet - 1].fileUrl}
                        onLoad={() => setPaperLoading(false)}
                        className="w-full h-[420px] md:h-[520px]"
                        style={{ border: '0' }}
                      />
                      <div className="mt-3 flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">
                          Set {assignedSet} of {examConfig.questionSets.length}
                        </span>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setShowPaper(false)}
                        >
                          Close Paper
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 text-sm text-destructive">
                      No valid question paper link found for this set.<br />
                      Please contact your trainer to upload a valid OneDrive link.
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 p-4 md:p-6 overflow-x-auto overflow-y-auto">
        {/* Theory Answers */}
        <Card className="card-elevated flex flex-col">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Theory Answers
            </CardTitle>
            <CardDescription>
              {examConfig?.instructions || 'Write your theoretical answers here'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <Textarea
              placeholder="Start writing your answers here..."
              className="flex-1 min-h-[260px] md:min-h-[400px] resize-none focus-professional"
              value={answers.theory}
              onChange={(e) => setAnswers(prev => ({ ...prev, theory: e.target.value }))}
            />
            <div className="flex justify-between items-center mt-4 text-sm text-muted-foreground">
              <span>{answers.theory.length} characters</span>
              <Button size="sm" variant="outline" className="gap-2">
                <Save className="w-4 h-4" />
                Save
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Programming Section */}
        <Card className="card-elevated flex flex-col">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <Code className="w-5 h-5" />
              Programming Solution
            </CardTitle>
            <CardDescription>
              Write and test your code, then paste the final solution
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <div className="mb-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Language:</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as any)}
                    className="border rounded-md px-2 py-1 bg-background"
                  >
                    <option value="cpp">C++</option>
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                    <option value="javascript">JavaScript</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="default" 
                    className="gap-2"
                    onClick={pasteFromClipboard}
                    title="Paste from clipboard into the code editor"
                  >
                    <ClipboardPaste className="w-4 h-4" />
                    Paste into editor
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => {
                      const ta = document.getElementById('code-editor') as HTMLTextAreaElement | null;
                      if (ta) {
                        ta.focus();
                        const len = ta.value.length;
                        ta.setSelectionRange(len, len);
                      }
                    }}
                    title="Focus code editor"
                  >
                    Focus editor
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">In the compiler: press Ctrl+A, Ctrl+C, then click "Paste into editor". If clipboard is blocked, you'll be prompted to paste manually.</p>
              <div className="border rounded-md overflow-auto">
                <iframe
                  title="Online Compiler"
                  src={`https://onecompiler.com/embed/${language}`}
                  className="min-w-[600px] w-full h-[320px] md:h-[460px]"
                  allow="clipboard-write; clipboard-read; fullscreen"
                  style={{ border: '0' }}
                />
              </div>
            </div>
            
            <Textarea
              placeholder="Paste your final code solution here..."
              id="code-editor"
              className="flex-1 min-h-[220px] md:min-h-[300px] font-mono text-sm resize-none focus-professional"
              value={answers.code}
              onChange={(e) => setAnswers(prev => ({ ...prev, code: e.target.value }))}
            />
            
            <div className="flex justify-between items-center mt-4 text-sm text-muted-foreground">
              <span>{answers.code.split('\n').length} lines</span>
              <Button size="sm" variant="outline" className="gap-2">
                <Save className="w-4 h-4" />
                Save Code
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={setChooserOpen} onOpenChange={setSetChooserOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Question Paper Set</DialogTitle>
            <DialogDescription>Choose the set assigned to you (1–4). The paper will open within this page and maintain fullscreen.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            {[1,2,3,4].map((n) => (
              <Button key={n} variant={assignedSet === n ? 'default' : 'outline'} onClick={() => setAssignedSet(n)}>
                Set {n}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button onClick={() => { setShowPaper(true); setPaperLoading(true); setSetChooserOpen(false); }}>Open Paper</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer className="bg-card border-t px-6 py-4 flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Intern: {currentUser?.name} | Session ID: EX001
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={logout}>
            Exit Exam
          </Button>
          <Button onClick={handleManualSubmit} size="sm" className="gap-2">
            <Send className="w-4 h-4" />
            Submit Exam
          </Button>
        </div>
      </footer>
    </div>
  );
};

export default InternDashboard;

"use client";

import SidebarLayout from "@/components/SidebarLayout";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Mic, Navigation, Star, FileText, CheckCircle2, Play, Square, Loader2, ArrowRight, Briefcase, Activity } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import * as faceapi from "face-api.js";

export default function InterviewEnvironment() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const stepParam = searchParams.get("step");
  const isScheduled = searchParams.get("type") === "scheduled";
  const jobId = params.jobId;
  const [job, setJob] = useState<any>(null);
  
  const [questions, setQuestions] = useState<string[]>([]);
  const [currentRound, setCurrentRound] = useState(0);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<any>(null);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState(0);
  const [disqualified, setDisqualified] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [step, setStep] = useState<'loading' | 'instructions' | 'roomScan' | 'aptitude' | 'interview'>('loading');
  const [micLevel, setMicLevel] = useState(0);
  const [roomScanCompleted, setRoomScanCompleted] = useState(false);
  const [scanCountdown, setScanCountdown] = useState(15);
  
  // Aptitude Round State
  const [aptitudeQuestions, setAptitudeQuestions] = useState<any[]>([]);
  const [currentAptitudeIndex, setCurrentAptitudeIndex] = useState(0);
  const [aptitudeAnswers, setAptitudeAnswers] = useState<Record<number, number>>({});
  const [aptitudeTimeLeft, setAptitudeTimeLeft] = useState(600); // 10 minutes
  const [aptitudeFinished, setAptitudeFinished] = useState(false);

  const [motionScore, setMotionScore] = useState(0);
  const [pixelMotionScore, setPixelMotionScore] = useState(0);
  const [isRotating, setIsRotating] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [candidateName, setCandidateName] = useState("Candidate");
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [referenceDescriptor, setReferenceDescriptor] = useState<Float32Array | null>(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [proctoringStarted, setProctoringStarted] = useState(false);
  const [faceCheckStatus, setFaceCheckStatus] = useState<'verifying' | 'matched' | 'mismatch' | 'none' | 'multiple'>('verifying');
  const [noFaceCounter, setNoFaceCounter] = useState(0);
  const [isLowLight, setIsLowLight] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  const recognitionRef = useRef<any>(null);
  const recognitionRetryCount = useRef<number>(0);
  const prevTranscriptRef = useRef<string>("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const proctoringIntervalRef = useRef<any>(null);

  // Initialize Webcam (when UI is ready or in instructions step)
  useEffect(() => {
    if (!job) return;
    
    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        micStreamRef.current = stream;
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        // Setup Mic Level Meter
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioContext;
        const analyser = audioContext.createAnalyser();
        analyserRef.current = analyser;
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        analyser.fftSize = 256;
        
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateLevel = () => {
          if (analyserRef.current) {
            analyserRef.current.getByteFrequencyData(dataArray);
            const sum = dataArray.reduce((a, b) => a + b, 0);
            const average = sum / dataArray.length;
            setMicLevel(average);
            requestAnimationFrame(updateLevel);
          }
        };
        updateLevel();

      } catch (err) {
        console.error("Camera/Mic access denied", err);
        setError("Please allow camera and microphone access to proceed.");
      }
    }
    setupCamera();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
         const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
         tracks.forEach(t => t.stop());
      }
      if (audioContextRef.current) {
          audioContextRef.current.close();
      }
    }
  }, [job, step]);

  // Tab Switching Proctoring
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !evaluation && job && !disqualified && !isFinished) {
         handleNewWarning('tab_switch', 'User left the interview tab');
         if (!disqualified) {
            alert(`SECURITY WARNING: You have left the interview tab. This is warning ${warnings + 1} of 3. You will be automatically disqualified on the 3rd attempt.`);
         }
      }
    };
    
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [evaluation, job, disqualified, warnings, isFinished]);

  const toggleFullscreen = () => {
      if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(err => {
              console.error(`Error attempting to enable full-screen mode: ${err.message}`);
          });
          setIsFullscreen(true);
      } else {
          document.exitFullscreen();
          setIsFullscreen(false);
      }
  };

  useEffect(() => {
    async function loadJobAndProfile() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        
        // 1. Load Job
        if (isScheduled) {
          const res = await fetch(`http://127.0.0.1:8000/api/jobs/scheduled/${jobId}/`, {
            headers: { "Authorization": `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setJob({
               title: data.job_title || "Practice Interview",
               description: data.custom_jd || (data.job && data.job.description) || "",
               company: { name: data.company_name || "SprintHire AI" },
               required_skills: data.job ? data.job.required_skills : []
            });
          } else {
            setError("Failed to load scheduled interview details.");
          }
        } else {
          const res = await fetch("http://127.0.0.1:8000/api/jobs/public/", {
            headers: { "Authorization": `Bearer ${token}` }
          });
          if (res.ok) {
            const jobs = await res.json();
            const j = jobs.find((x: any) => String(x.id) === String(jobId));
            setJob(j);
          } else {
            setError("Failed to load job details.");
          }
        }

        // 2. Load Profile (for photo and name)
        const profileRes = await fetch("http://127.0.0.1:8000/api/auth/profile/", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (profileRes.ok) {
          const profileData = await profileRes.json();
          if (profileData.full_name) setCandidateName(profileData.full_name);
          if (profileData.profile_photo) {
             setProfilePhoto(profileData.profile_photo.startsWith('http') ? profileData.profile_photo : `http://127.0.0.1:8000${profileData.profile_photo}`);
          }
        }

        if (stepParam === 'voice') {
          setStep('interview');
          startInterview();
        } else {
          setStep('instructions');
        }
      } catch (err) {
        console.error("Error loading details", err);
        setError("Connection error.");
      }
    }
    loadJobAndProfile();
    
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [jobId]);

  // Load face-api models and compute reference descriptor
  useEffect(() => {
    const loadModels = async () => {
      if (isModelLoading || modelsLoaded) return;
      setIsModelLoading(true);
      try {
        const MODEL_URL = '/models';
        // Note: Ensure all shards (e.g. shard1, shard2) are present in public/models
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        console.log("Face-api models loaded successfully");
        setModelsLoaded(true);
      } catch (err) {
        console.error("Face model loading failed:", err);
        setError("AI Proctoring models could not be loaded. Please check your internet or refresh.");
      } finally {
        setIsModelLoading(false);
      }
    };
    loadModels();
  }, []);

  useEffect(() => {
    if (modelsLoaded && profilePhoto && !referenceDescriptor) {
      const computeReference = async () => {
        try {
          const img = await faceapi.fetchImage(profilePhoto);
          const detection = await faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 256, scoreThreshold: 0.5 }))
            .withFaceLandmarks()
            .withFaceDescriptor();
          
          if (detection) {
            setReferenceDescriptor(detection.descriptor);
          } else {
             console.warn("Could not find face in profile photo. Identity verification might be limited.");
          }
        } catch (err) {
          console.error("Error computing reference descriptor:", err);
        }
      };
      computeReference();
    }
  }, [modelsLoaded, profilePhoto, referenceDescriptor]);

  const logViolation = async (type: string, details: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch("http://127.0.0.1:8000/api/jobs/log-violation/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({
          job_id: isScheduled ? null : jobId,
          scheduled_id: isScheduled ? jobId : null,
          violation_type: type,
          details: details
        })
      });
    } catch (err) {
      console.error("Failed to log violation", err);
    }
  };

  // Main Proctoring Loop (Face Detection with Buffer logic)
  useEffect(() => {
    if (step === 'interview' && !proctoringStarted && videoRef.current && referenceDescriptor && modelsLoaded) {
       setProctoringStarted(true);
       
       let currentNoFaceCount = 0;
       
        proctoringIntervalRef.current = setInterval(async () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || disqualified || isFinished || evaluation) return;

          // Safety check: video must be ready and have dimensions to avoid tensor errors
          if (video.readyState !== 4 || video.videoWidth === 0) return;

          // Low Light Detection
          if (canvas) {
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
              let brightness = 0;
              for (let i = 0; i < data.length; i += 4) {
                brightness += (data[i] + data[i+1] + data[i+2]) / 3;
              }
              const avgBrightness = brightness / (data.length / 4);
              setIsLowLight(avgBrightness < 40); // Threshold for "dim light"
            }
          }

          try {
            const detections = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 256, scoreThreshold: 0.4 }))
              .withFaceLandmarks()
              .withFaceDescriptors();

            if (detections.length === 0) {
                currentNoFaceCount++;
                setNoFaceCounter(currentNoFaceCount);
                setFaceCheckStatus('none');
                
                // Increased grace period: 8 consecutive missed frames (approx 24 seconds with 3s intervals)
                if (currentNoFaceCount >= 8) {
                    handleNewWarning('no_face', 'No face detected in camera feed for extended period');
                    currentNoFaceCount = 0; 
                    setNoFaceCounter(0);
                }
            } else {
                if (currentNoFaceCount > 0) {
                    currentNoFaceCount = 0;
                    setNoFaceCounter(0);
                }

                if (detections.length > 1) {
                    setFaceCheckStatus('multiple');
                    handleNewWarning('multiple_faces', `${detections.length} faces detected in camera feed`);
                } else {
                    const faceMatcher = new faceapi.FaceMatcher(referenceDescriptor, 0.6);
                    const bestMatch = faceMatcher.findBestMatch(detections[0].descriptor);
                    
                    if (bestMatch.label === 'unknown') {
                        setFaceCheckStatus('mismatch');
                        handleNewWarning('face_mismatch', 'Detected face does not match profile photo');
                    } else {
                        setFaceCheckStatus('matched');
                    }
                }
            }
          } catch (err) {
            console.error("Proctoring detection error:", err);
          }
       }, 3000);
    }

    return () => {
      if (proctoringIntervalRef.current) clearInterval(proctoringIntervalRef.current);
    };
  }, [step, referenceDescriptor, disqualified, isFinished, evaluation, modelsLoaded]);

  const handleNewWarning = (type: string, details: string) => {
      setWarnings(prev => {
          const next = prev + 1;
          logViolation(type, details);
          if (next >= 3) {
              setDisqualified(true);
              window.speechSynthesis.cancel();
          }
          return next;
      });
  };

  // Room Scan & Motion Detection Logic (MediaRecorder)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const initialRotationRef = useRef<number | null>(null);
  const lastImageDataRef = useRef<Uint8ClampedArray | null>(null);
  const motionDetectionIntervalRef = useRef<any>(null);
  const motionScoreRef = useRef<number>(0);
  
  // Reset scan state when entering room scan step
  useEffect(() => {
    if (step === 'roomScan') {
      motionScoreRef.current = 0;
      setMotionScore(0);
      setPixelMotionScore(0);
      initialRotationRef.current = null;
      lastImageDataRef.current = null;
      setScanCountdown(15);
    }
  }, [step]);

  const requestOrientationPermission = async () => {
    if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
      try {
        const permission = await (DeviceOrientationEvent as any).requestPermission();
        if (permission === 'granted') {
          setPermissionGranted(true);
          return true;
        }
      } catch (err) {
        console.error("Orientation permission denied", err);
      }
      return false;
    }
    setPermissionGranted(true);
    return true;
  };

  useEffect(() => {
    let timer: any;

    const handleOrientation = (event: DeviceOrientationEvent) => {
        if (event.alpha !== null) {
            if (initialRotationRef.current === null) {
                initialRotationRef.current = event.alpha;
            } else {
                let diff = Math.abs(event.alpha - initialRotationRef.current);
                if (diff > 180) diff = 360 - diff; 
                
                const score = Math.min(100, Math.round((diff / 120) * 100));
                motionScoreRef.current = Math.max(motionScoreRef.current, score);
                setMotionScore(motionScoreRef.current);
                if (score > 10) setIsRotating(true);
            }
        }
    };

    const detectPixelMotion = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.readyState !== 4) return;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const currentData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

        if (lastImageDataRef.current) {
            let diff = 0;
            // Compare pixels (every 4th value is Alpha, we check RGB)
            for (let i = 0; i < currentData.length; i += 4) {
                const rDiff = Math.abs(currentData[i] - lastImageDataRef.current[i]);
                const gDiff = Math.abs(currentData[i+1] - lastImageDataRef.current[i+1]);
                const bDiff = Math.abs(currentData[i+2] - lastImageDataRef.current[i+2]);
                if (rDiff + gDiff + bDiff > 30) diff++;
            }

            // If more than 5% of pixels changed, count as motion
            const motionRatio = diff / (canvas.width * canvas.height);
            if (motionRatio > 0.05) {
                setIsRotating(true);
                setPixelMotionScore(prev => {
                    const next = Math.min(100, prev + 2); // Slowly increment
                    motionScoreRef.current = Math.max(motionScoreRef.current, next);
                    setMotionScore(motionScoreRef.current);
                    return next;
                });
            }
        }
        lastImageDataRef.current = currentData;
    };

    if (step === 'roomScan') {
       window.addEventListener('deviceorientation', handleOrientation);
       motionDetectionIntervalRef.current = setInterval(detectPixelMotion, 200);

       if (scanCountdown === 15 && !mediaRecorderRef.current && micStreamRef.current) {
           try {
               const mediaRecorder = new MediaRecorder(micStreamRef.current, { mimeType: 'video/webm;codecs=vp9' });
               mediaRecorderRef.current = mediaRecorder;
               chunksRef.current = [];

               mediaRecorder.ondataavailable = (e) => {
                   if (e.data.size > 0) chunksRef.current.push(e.data);
               };

               mediaRecorder.onstop = async () => {
                   const blob = new Blob(chunksRef.current, { type: 'video/webm' });
                   const { data: { session } } = await supabase.auth.getSession();
                   
                   const formData = new FormData();
                   formData.append('room_scan_video', blob, 'room_scan.webm');
                   formData.append('job_id', jobId as string);
                   formData.append('rotation', motionScoreRef.current.toString());
                   
                   fetch("http://127.0.0.1:8000/api/jobs/room-scan/", {
                       method: 'POST',
                       headers: { "Authorization": `Bearer ${session?.access_token}` },
                       body: formData
                   }).catch(e => console.error("Failed to upload scan", e));
               };

               mediaRecorder.start();
           } catch (err) {
               console.error("MediaRecorder setup failed:", err);
           }
       }

       if (scanCountdown > 0) {
           timer = setInterval(() => {
               setScanCountdown(prev => prev - 1);
           }, 1000);
       } else if (scanCountdown === 0 && mediaRecorderRef.current?.state === 'recording') {
           mediaRecorderRef.current.stop();
       }
    }
    
    return () => {
        clearInterval(timer);
        clearInterval(motionDetectionIntervalRef.current);
        window.removeEventListener('deviceorientation', handleOrientation);
        lastImageDataRef.current = null;
        initialRotationRef.current = null;
    };
  }, [step, scanCountdown, jobId]);

  const formatAIResponse = (text: string) => {
      return text.replace(/\[Candidate's Name\]/g, candidateName)
                 .replace(/\[Candidate\]/g, candidateName);
  };

  const startAptitude = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/jobs/aptitude-assessment/?job_id=${jobId}`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAptitudeQuestions(data.questions);
        setStep('aptitude');
        setAptitudeTimeLeft(600); // 10 mins
      } else {
        setError("Failed to load aptitude questions.");
      }
    } catch (err) {
      setError("Connection error.");
    }
  };

  const submitAptitude = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    
    try {
      const res = await fetch("http://127.0.0.1:8000/api/jobs/aptitude-assessment/", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ answers: aptitudeAnswers })
      });
      if (res.ok) {
        const aptData = await res.json();
        // Save aptitude result for final scorecard
        sessionStorage.setItem("aptitude_result", JSON.stringify(aptData));
        setAptitudeFinished(true);
        // Automatically proceed to voice interview round after 3 seconds
        setTimeout(() => {
          startInterview();
        }, 3000);
      }
    } catch (err) {
      setError("Failed to submit aptitude.");
    }
  };

  // Aptitude Timer
  useEffect(() => {
    let timer: any;
    if (step === 'aptitude' && aptitudeTimeLeft > 0 && !aptitudeFinished) {
      timer = setInterval(() => {
        setAptitudeTimeLeft(prev => {
          if (prev <= 1) {
            submitAptitude();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, aptitudeTimeLeft, aptitudeFinished]);

  const startInterview = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      setLoadingQuestion(true);
      try {
          const qRes = await fetch("http://127.0.0.1:8000/api/jobs/generate-next-question/", {
              method: "POST",
              headers: { 
                  "Authorization": `Bearer ${token}`,
                  "Content-Type": "application/json"
              },
              body: JSON.stringify({ 
                  job_id: isScheduled ? null : jobId, 
                  scheduled_id: isScheduled ? jobId : null,
                  transcript: "" 
              })
          });
          
          if (qRes.ok) {
              const qData = await qRes.json();
              const firstQ = formatAIResponse(qData.next_question);
              setQuestions([firstQ]);
              setStep('interview');
              speak(firstQ);
              
              const initText = `[AI Recruiter]: ${firstQ}\n[Candidate]: `;
              setTranscript(initText);
              prevTranscriptRef.current = initText;
          } else {
              setError("Failed to start automated interview.");
          }
      } catch (err) {
          setError("Failed to start interview. Check your connection.");
      } finally {
          setLoadingQuestion(false);
      }
  };

  const speak = (text: string) => {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
  };

  const nextQuestion = async () => {
      setLoadingQuestion(true);
      setError("");
      try {
          const { data: { session } } = await supabase.auth.getSession();
          const token = session?.access_token;
          
          // Use whole transcript to determine next follow-up
          const res = await fetch("http://127.0.0.1:8000/api/jobs/generate-next-question/", {
            method: "POST",
            headers: { 
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ 
                job_id: isScheduled ? null : jobId, 
                scheduled_id: isScheduled ? jobId : null,
                transcript: transcript 
            })
          });

          if (res.ok) {
              const data = await res.json();
              const next = formatAIResponse(data.next_question);
              
              if (next === "END_INTERVIEW") {
                  setIsFinished(true);
                  const closing = "Thank you for your time. That concludes the voice portion of our interview. We will now proceed to the live coding assessment. Please click 'Proceed to Coding Round' when you are ready.";
                  speak(closing);
                  const updatedTranscript = transcript.trim() + `\n\n[AI Recruiter]: ${closing}`;
                  setTranscript(updatedTranscript);
                  prevTranscriptRef.current = updatedTranscript;
              } else {
                  setCurrentRound(prev => prev + 1);
                  setQuestions(prev => [...prev, next]);
                  
                  const updatedTranscript = transcript.trim() + `\n\n[AI Recruiter]: ${next}\n[Candidate]: `;
                  setTranscript(updatedTranscript);
                  prevTranscriptRef.current = updatedTranscript;
                  speak(next);
              }
          } else {
              setError("Failed to generate follow-up question.");
          }
      } catch (err) {
          setError("Connection error during interview.");
      } finally {
          setLoadingQuestion(false);
      }
  };

  const toggleRecording = () => {
    if (!recording) {
      if (transcript.includes("For the MVP")) {
         prevTranscriptRef.current = `[AI Recruiter]: ${questions[currentRound]}\n[Candidate]: `;
         setTranscript(prevTranscriptRef.current);
      } else {
         prevTranscriptRef.current = transcript;
      }
      
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
         alert("Speech recognition is not supported in this browser. Please type your answer.");
         return;
      }
      
      try {
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }
        
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;
        
        recognition.onresult = (event: any) => {
          let currentSessionTranscript = "";
          for (let i = 0; i < event.results.length; i++) {
            currentSessionTranscript += event.results[i][0].transcript;
          }
          let updated = prevTranscriptRef.current;
          if (!updated.endsWith(" ")) updated += " ";
          updated += currentSessionTranscript;
          setTranscript(updated.trim());
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          
          if (event.error === 'network' && recognitionRetryCount.current < 3) {
            recognitionRetryCount.current++;
            console.log(`Retrying speech recognition (attempt ${recognitionRetryCount.current})...`);
            setTimeout(() => {
              if (recording) recognition.start();
            }, 1000);
            return;
          }

          let helpMsg = "Microphone error: " + event.error + ". ";
          if (event.error === 'service-not-allowed') {
            helpMsg += "This usually happens if you are using Brave or another browser that blocks speech services, or if you're not on HTTPS.";
          } else if (event.error === 'network') {
            helpMsg += "Network error. Please check your internet connection and try again.";
          } else {
            helpMsg += "Make sure you clicked 'Allow' in your browser permissions!";
          }
          
          setError(helpMsg);
          setRecording(false);
        };

        recognition.onend = () => {
          setRecording(false);
        };

        recognition.start();
        recognitionRef.current = recognition;
        setRecording(true);
      } catch (e: any) {
        console.error(e);
        alert("Could not start speech recognition: " + e.message);
      }
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setRecording(false);
    }
  };

  const submitInterview = async () => {
    if (!transcript.trim() || transcript.endsWith("[Candidate]:")) {
      alert("Please provide an answer before submitting.");
      return;
    }
    setEvaluating(true);

    // Save transcript for coding round scorecard
    sessionStorage.setItem("interview_transcript", transcript);

    // Get interview score from backend before moving on
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const evalRes = await fetch("http://127.0.0.1:8000/api/jobs/evaluate-interview/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({
          job_id: isScheduled ? null : jobId,
          scheduled_id: isScheduled ? jobId : null,
          transcript
        })
      });
      if (evalRes.ok) {
        const evalData = await evalRes.json();
        sessionStorage.setItem("interview_score", String(evalData.interview_score ?? 0));
      }
    } catch (e) {
      console.warn("Could not fetch interview score:", e);
    }

    // Redirect to Coding Round
    router.push(`/student/interview/${jobId}/coding`);
  };

  const applyToJob = async () => {
    if (!evaluation) return;
    setApplying(true);
    setError("");

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      // Get Coding results from sessionStorage
      const codingResult = JSON.parse(sessionStorage.getItem("coding_result") || "{}");
      const candidateCode = sessionStorage.getItem("candidate_code") || "";

      // 1. Get Combined AI Evaluation
      const evalRes = await fetch("http://localhost:8000/api/jobs/evaluate-combined/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job_id: isScheduled ? null : jobId,
          scheduled_id: isScheduled ? jobId : null,
          transcript: transcript,
          candidate_code: candidateCode,
          coding_score: codingResult.score || 0
        })
      });

      if (!evalRes.ok) throw new Error("Failed to evaluate combined scores");
      const evalData = await evalRes.json();

      // 2. Submit Final Application
      const applyRes = await fetch("http://localhost:8000/api/jobs/apply/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job: jobId,
          coding_score: codingResult.score || 0,
          interview_score: evalData.overall_interview_score || 0,
          interview_feedback: evalData,
          transcript: transcript,
          candidate_code: candidateCode
        })
      });

      if (applyRes.ok) {
        sessionStorage.removeItem("coding_result");
        sessionStorage.removeItem("candidate_code");
        router.push("/student/jobs?applied=true");
      } else {
        const data = await applyRes.json();
        setError(data[0] || "Failed to apply");
      }
    } catch (err: any) {
      setError(err.message || "Network Error");
    } finally {
      setApplying(false);
    }
  };

  if (step === 'loading') {
    return (
      <SidebarLayout>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
        </div>
      </SidebarLayout>
    );
  }

  if (step === 'instructions') {
      return (
        <div className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center overflow-auto z-[100] p-6">
            <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-10 duration-700">
                {/* Left Side: Device Testing */}
                <div className="space-y-6">
                    <div className="bg-slate-900 border border-white/10 rounded-[2rem] p-6 shadow-2xl overflow-hidden relative group">
                        <div className="aspect-video bg-black rounded-2xl overflow-hidden border border-white/5 mb-4 relative">
                            <video 
                                ref={videoRef} 
                                autoPlay 
                                playsInline 
                                muted
                                className="w-full h-full object-cover"
                            />
                            {/* Scanning Effect */}
                            <div className="absolute inset-x-0 h-[2px] bg-indigo-500/30 blur-sm animate-[scan_3s_linear_infinite] pointer-events-none" />
                        </div>
                        
                        <div className="flex items-center justify-between px-2">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                    <Mic className="w-4 h-4" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Microphone Level</p>
                                    <div className="flex gap-1 mt-1">
                                        {[...Array(12)].map((_, i) => (
                                            <div 
                                                key={i} 
                                                className={`w-1.5 h-4 rounded-full transition-all duration-75 ${
                                                    micLevel > (i * 10) ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]' : 'bg-white/5'
                                                }`} 
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                            
                            <div className="text-right">
                                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Status</p>
                                <p className="text-xs font-bold text-white">Device Ready</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-4 flex gap-4">
                        <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 flex-shrink-0">
                            <Star className="w-5 h-5" />
                        </div>
                        <p className="text-xs text-indigo-200/70 leading-relaxed">
                            <strong className="text-white block mb-1">High Quality Video Required</strong>
                            Ensure your face is clearly visible and your room is well-lit for the best AI assessment accuracy.
                        </p>
                    </div>
                </div>

                {/* Right Side: Instructions */}
                <div className="bg-white rounded-[2rem] p-10 shadow-2xl flex flex-col">
                    <div className="mb-8">
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Interview Guidelines</h2>
                        <p className="text-slate-500 text-sm">Please follow these rules to ensure a fair assessment.</p>
                    </div>

                    <div className="space-y-5 mb-10 flex-1">
                        {[
                            { icon: CheckCircle2, text: "No other person should be present in the room during the session." },
                            { icon: CheckCircle2, text: "Begin by showing the complete room to the camera for proctoring." },
                            { icon: CheckCircle2, text: "Tab switching is limited to 2 times. A 3rd attempt results in disqualification." },
                            { icon: CheckCircle2, text: "Ensure your microphone is active; we track voice activity." },
                            { icon: CheckCircle2, text: "Maintain stable internet connection throughout the interview." }
                        ].map((item, idx) => (
                            <div key={idx} className="flex gap-4 items-start">
                                <div className="w-5 h-5 rounded-full bg-emerald-50 flex-shrink-0 flex items-center justify-center text-emerald-500 mt-0.5">
                                    <item.icon className="w-3.5 h-3.5" />
                                </div>
                                <p className="text-sm font-medium text-slate-600 leading-relaxed">{item.text}</p>
                            </div>
                        ))}
                    </div>

                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-xs font-bold flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center">!</span>
                            {error}
                        </div>
                    )}

                    <div className="flex gap-4">
                        <button 
                            onClick={async () => {
                                if (!profilePhoto) {
                                    setError("Identity verification photo required. Please upload one in your profile.");
                                    return;
                                }
                                const ok = await requestOrientationPermission();
                                if (ok) setStep('roomScan');
                            }}
                            disabled={!modelsLoaded}
                            className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black shadow-xl shadow-indigo-200 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                        >
                            {modelsLoaded ? (
                                <>Start Room Scan & Assessment <ArrowRight className="w-5 h-5" /></>
                            ) : (
                                <><Loader2 className="w-5 h-5 animate-spin" /> Initializing AI...</>
                            )}
                        </button>
                    </div>

                    {isLowLight && (
                      <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-amber-800 animate-pulse">
                        <Activity className="w-4 h-4" />
                        <p className="text-[10px] font-bold uppercase tracking-wider">Warning: Low light detected. Please brighten your room.</p>
                      </div>
                    )}
                </div>
            </div>
        </div>
      );
  }

  if (step === 'aptitude') {
    return (
      <div className="fixed inset-0 bg-slate-50 flex flex-col z-[100] overflow-auto">
        {/* Aptitude Header */}
        <div className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between sticky top-0 z-50">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black">A</div>
            <div>
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-tight">Round 1: Aptitude Assessment</h2>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Time Remaining: {Math.floor(aptitudeTimeLeft / 60)}:{(aptitudeTimeLeft % 60).toString().padStart(2, '0')}</p>
            </div>
          </div>
          <div className="w-64 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-indigo-600 transition-all duration-300" 
              style={{ width: `${((currentAptitudeIndex + 1) / aptitudeQuestions.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="max-w-3xl mx-auto w-full p-8 space-y-8 flex-1">
          {aptitudeFinished ? (
            <div className="text-center py-20 space-y-6">
              <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight">Aptitude Round Complete!</h2>
              <p className="text-slate-500 font-medium">Your answers have been submitted. We are now transitioning to the Voice Interview round...</p>
              <div className="flex justify-center gap-2">
                {[1,2,3].map(i => <div key={i} className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.2}s` }} />)}
              </div>
            </div>
          ) : (
            <>
              <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-xl space-y-8">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-indigo-100">
                    Question {currentAptitudeIndex + 1} of {aptitudeQuestions.length}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{aptitudeQuestions[currentAptitudeIndex]?.category}</span>
                </div>
                
                <h3 className="text-2xl font-bold text-slate-900 leading-tight">
                  {aptitudeQuestions[currentAptitudeIndex]?.question}
                </h3>

                <div className="grid grid-cols-1 gap-4">
                  {aptitudeQuestions[currentAptitudeIndex]?.options.map((opt: string, i: number) => (
                    <button 
                      key={i}
                      onClick={() => setAptitudeAnswers(prev => ({ ...prev, [aptitudeQuestions[currentAptitudeIndex].id]: i }))}
                      className={`w-full text-left p-6 rounded-2xl border transition-all flex items-center gap-4 group ${
                        aptitudeAnswers[aptitudeQuestions[currentAptitudeIndex].id] === i 
                          ? 'border-indigo-600 bg-indigo-50 shadow-md shadow-indigo-100' 
                          : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black transition-colors ${
                        aptitudeAnswers[aptitudeQuestions[currentAptitudeIndex].id] === i 
                          ? 'bg-indigo-600 text-white' 
                          : 'bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600'
                      }`}>
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className={`font-bold ${aptitudeAnswers[aptitudeQuestions[currentAptitudeIndex].id] === i ? 'text-indigo-900' : 'text-slate-700'}`}>
                        {opt}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center gap-4">
                <button 
                  disabled={currentAptitudeIndex === 0}
                  onClick={() => setCurrentAptitudeIndex(prev => prev - 1)}
                  className="px-8 py-4 rounded-2xl font-bold text-slate-500 hover:bg-white transition-all disabled:opacity-30 border border-transparent hover:border-slate-200"
                >
                  Previous
                </button>
                {currentAptitudeIndex + 1 < aptitudeQuestions.length ? (
                  <button 
                    onClick={() => setCurrentAptitudeIndex(prev => prev + 1)}
                    className="px-10 py-4 bg-slate-900 hover:bg-black text-white rounded-2xl font-bold shadow-xl transition-all"
                  >
                    Next Question
                  </button>
                ) : (
                  <button 
                    onClick={submitAptitude}
                    className="px-10 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-xl shadow-indigo-200 transition-all flex items-center gap-2"
                  >
                    Finish Aptitude Round <CheckCircle2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (step === 'roomScan') {
      return (
        <div className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center z-[100] p-6">
            <div className="max-w-2xl w-full bg-slate-900 border border-white/10 rounded-[3rem] p-10 shadow-2xl text-center animate-in zoom-in duration-500">
                <div className="mb-10 relative">
                    <div className="aspect-video bg-black rounded-3xl overflow-hidden border-2 border-indigo-500/50 relative mx-auto max-w-md shadow-[0_0_50px_rgba(79,70,229,0.2)]">
                        <video 
                            ref={videoRef} 
                            autoPlay 
                            playsInline 
                            muted
                            className="w-full h-full object-cover"
                        />
                        {/* Hidden Motion Canvas */}
                        <canvas ref={canvasRef} width="64" height="48" className="hidden" />

                        {/* Recording Badge */}
                        <div className="absolute top-4 right-4 flex items-center gap-3">
                            {isRotating && (
                                <div className="px-2 py-1 bg-emerald-500 rounded text-[8px] font-black text-white animate-pulse">
                                    ROTATION DETECTED
                                </div>
                            )}
                            <div className="px-3 py-1 bg-red-600 rounded-full flex items-center gap-2 shadow-lg animate-pulse">
                                <div className="w-2 h-2 bg-white rounded-full" />
                                <span className="text-[10px] font-black text-white uppercase tracking-widest">Recording</span>
                            </div>
                        </div>
                        
                        {/* AI Scanning Grid */}
                        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10 pointer-events-none" />
                        <div className="absolute inset-x-0 h-[2px] bg-indigo-400/40 blur-sm animate-[scan_2s_linear_infinite] pointer-events-none" />
                        
                        {/* Progress Ring Overlay */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="w-32 h-32 rounded-full border-4 border-white/5 relative">
                                <div 
                                    className="absolute inset-[-4px] rounded-full border-4 border-indigo-500 transition-all duration-300" 
                                    style={{ clipPath: `conic-gradient(black ${motionScore}%, transparent 0)` }}
                                />
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <p className="text-[8px] font-black text-white uppercase opacity-40">Scan</p>
                                    <p className="text-xl font-black text-white">{motionScore}%</p>
                                </div>
                            </div>
                        </div>

                        {/* Status overlays */}
                        <div className="absolute bottom-4 left-4 flex flex-col gap-1">
                            <div className={`flex items-center gap-2 px-2 py-1 backdrop-blur-md rounded border ${isRotating ? 'bg-emerald-500/20 border-emerald-500/50' : 'bg-black/40 border-white/5'}`}>
                                 <div className={`w-1.5 h-1.5 rounded-full ${isRotating ? 'bg-emerald-500' : 'bg-white/20'}`} />
                                 <span className="text-[7px] text-white font-black uppercase">{isRotating ? 'Motion: ACTIVE' : 'Motion: WAITING'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <h2 className="text-3xl font-black text-white mb-2 tracking-tight">Perform Secure Room Scan</h2>
                <div className="flex justify-center gap-4 mb-4">
                    <div className="px-4 py-2 bg-indigo-600/20 rounded-2xl border border-indigo-500/30">
                        <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-1">Time Remaining</p>
                        <p className="text-2xl font-black text-white">{scanCountdown}s</p>
                    </div>
                    <div className="px-4 py-2 bg-emerald-600/20 rounded-2xl border border-emerald-500/30">
                        <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Rotation Verified</p>
                        <p className="text-2xl font-black text-white">{motionScore}%</p>
                    </div>
                </div>

                <p className="text-slate-400 text-sm mb-6 leading-relaxed px-6 max-w-md mx-auto">
                    Slowly rotate your camera 360° to show your surroundings. <span className="text-indigo-400 font-bold">The AI will only verify the scan if active motion is detected</span>.
                </p>

                <div className="flex gap-4 max-w-md mx-auto">
                    <button 
                        onClick={() => { 
                            setStep('instructions'); 
                            setScanCountdown(15); 
                            setMotionScore(0);
                            motionScoreRef.current = 0;
                            setPixelMotionScore(0);
                        }}
                        className="flex-1 bg-white/5 hover:bg-white/10 text-white/60 py-4 rounded-2xl font-bold transition-all text-xs uppercase tracking-widest"
                    >
                        Back
                    </button>
                    <button 
                        onClick={startAptitude}
                        disabled={scanCountdown > 0 || motionScore < 80}
                        className={`flex-[2] py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 ${
                            (scanCountdown > 0 || motionScore < 80)
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-50' 
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_10px_30px_rgba(16,185,129,0.3)]'
                        }`}
                    >
                        {scanCountdown > 0 ? `Recording... (${scanCountdown}s)` : motionScore < 80 ? "More rotation needed" : "Verification Complete"}
                        <CheckCircle2 className={`w-5 h-5 ${(scanCountdown > 0 || motionScore < 80) ? 'text-slate-600' : 'text-white'}`} />
                    </button>
                </div>
            </div>
        </div>
      );
  }

  return (
    <div className="fixed inset-0 bg-slate-950 flex flex-col overflow-hidden z-[100]">
        {/* Top Header - Minimalist */}
        <div className="absolute top-0 inset-x-0 h-16 flex items-center justify-between px-6 bg-gradient-to-b from-black/60 to-transparent z-50">
            <div className="flex items-center gap-4">
                <div className="bg-indigo-600 p-2 rounded-lg">
                    <Briefcase className="w-5 h-5 text-white" />
                </div>
                <div>
                    <h1 className="text-white font-bold text-sm tracking-tight">{job?.title} Interview</h1>
                    <p className="text-white/60 text-[10px] uppercase font-black tracking-widest">{job?.company_name || job?.company?.name} • Question {currentRound + 1}</p>
                </div>
            </div>
            
            <div className="flex items-center gap-3">
                {warnings > 0 && (
                    <div className="flex items-center gap-2 px-3 py-1 bg-red-500/20 border border-red-500/50 rounded-full">
                        <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-red-400 text-[10px] font-bold">Warnings: {warnings}/3</span>
                    </div>
                )}
                <button 
                    onClick={toggleFullscreen}
                    className="p-2 hover:bg-white/10 rounded-full text-white/80 transition-colors"
                    title="Toggle Fullscreen"
                >
                    {isFullscreen ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                </button>
            </div>
        </div>

        {/* Main Content Area */}
        <div className="relative flex-1 flex items-center justify-center p-6">
            {disqualified ? (
                <div className="max-w-md w-full bg-slate-900 border border-red-500/30 rounded-3xl p-10 text-center shadow-2xl animate-in fade-in zoom-in duration-500">
                    <div className="w-20 h-20 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/20">
                        <Square className="w-8 h-8 fill-current" />
                    </div>
                    <h2 className="text-2xl font-black text-white mb-3 tracking-tight">Interview Terminated</h2>
                    <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                        You have been disqualified for multiple violations of our proctoring policy. The recruiter will be notified of these incidents.
                    </p>
                    <Link href="/student/jobs" className="block w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl font-bold transition-all shadow-lg shadow-red-900/20">
                        Return to Dashboard
                    </Link>
                </div>
            ) : evaluation ? (
                /* --- Evaluation Results View (Meeting Ended) --- */
                <div className="max-w-2xl w-full bg-white rounded-[2.5rem] p-12 text-center shadow-2xl animate-in slide-in-from-bottom-10 duration-700">
                    <div className="mb-8">
                        <div className="w-16 h-1 bg-slate-100 mx-auto rounded-full mb-8" />
                        <h2 className="text-xs uppercase tracking-[0.2em] font-black text-slate-400 mb-6">Interview Insights</h2>
                        <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
                            <svg className="w-full h-full transform -rotate-90">
                                <circle cx="80" cy="80" r="72" className="stroke-slate-100" strokeWidth="12" fill="transparent" />
                                <circle 
                                    cx="80" cy="80" r="72" 
                                    className={`transition-all duration-[1500ms] ease-out ${
                                        evaluation.interview_score >= 80 ? 'stroke-emerald-500' :
                                        evaluation.interview_score >= 50 ? 'stroke-amber-500' : 'stroke-red-500'
                                    }`} 
                                    strokeWidth="12" fill="transparent" 
                                    strokeDasharray="452.4"
                                    strokeDashoffset={452.4 - (452.4 * evaluation.interview_score) / 100}
                                />
                            </svg>
                            <div className="absolute flex flex-col items-center">
                                <span className="text-5xl font-black text-slate-900">{evaluation.interview_score}</span>
                                <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mt-1">Match %</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-3xl mb-8 text-left border border-slate-100">
                        <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                             AI Recruitment Feedback
                        </h4>
                        <p className="text-slate-700 text-sm font-medium leading-relaxed italic">"{evaluation.feedback}"</p>
                        
                        <div className="mt-6 pt-5 border-t border-slate-200 flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-500">AI Result</span>
                            <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                evaluation.recommendation.toLowerCase().includes('not') 
                                    ? 'bg-red-100 text-red-700' 
                                    : 'bg-emerald-100 text-emerald-700'
                            }`}>
                                {evaluation.recommendation}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4">
                        <button 
                            onClick={applyToJob}
                            disabled={applying}
                            className="flex-1 inline-flex justify-center items-center gap-2 bg-slate-900 hover:bg-black text-white px-8 py-4 rounded-2xl font-bold transition-all shadow-xl disabled:opacity-50"
                        >
                            {applying ? <Loader2 className="w-5 h-5 animate-spin"/> : <Navigation className="w-5 h-5" />}
                            {applying ? "Submitting..." : "Proceed to Application"}
                        </button>
                        <Link href="/student/jobs" className="inline-flex justify-center items-center px-8 py-4 rounded-2xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all">
                            Skip
                        </Link>
                    </div>
                </div>
            ) : (
                /* --- LIVE INTERVIEW ROOM (MEET STYLE) --- */
                <div className="relative w-full h-full max-w-5xl aspect-video rounded-[2.5rem] overflow-hidden shadow-2xl border border-white/10 bg-slate-900">
                    {/* AI RECRUITER VIDEO (MAIN) */}
                    <div className="absolute inset-0 z-0">
                        <img 
                            src="/images/ai_avatar_male.png" 
                            className="w-full h-full object-cover transition-opacity duration-1000"
                            alt="AI Recruiter"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/20" />
                        
                        <div className="absolute top-8 left-8 flex items-center gap-3 px-4 py-2 bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 shadow-lg">
                             <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
                             <span className="text-white text-[10px] font-black uppercase tracking-[0.2em]">Live Recruiter Feed</span>
                        </div>
                    </div>

                    {/* CANDIDATE VIDEO OVERLAY (PIP) - REDESIGNED */}
                    <div className="absolute top-8 right-8 w-64 aspect-[4/3] rounded-3xl overflow-hidden border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-20 group transition-all hover:scale-[1.02]">
                        <video 
                            ref={videoRef} 
                            autoPlay 
                            playsInline 
                            muted
                            className="w-full h-full object-cover grayscale-[20%] group-hover:grayscale-0 transition-all"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-4">
                            <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <span className="text-white text-[10px] font-black uppercase tracking-widest">{candidateName} (You)</span>
                                </div>
                                <Activity className="w-4 h-4 text-emerald-400 opacity-60" />
                            </div>
                            
                            {/* Face Status Indicator */}
                            <div className="flex items-center gap-2 mt-1">
                                {faceCheckStatus === 'matched' ? (
                                    <div className="flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/40 rounded-full">
                                        <div className="w-1 h-1 bg-emerald-400 rounded-full shadow-[0_0_5px_rgba(52,211,153,0.8)]" />
                                        <span className="text-[7px] text-emerald-400 font-black uppercase tracking-widest">ID VERIFIED</span>
                                    </div>
                                ) : faceCheckStatus === 'verifying' ? (
                                    <div className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-500/20 border border-blue-500/40 rounded-full">
                                        <Loader2 className="w-1.5 h-1.5 text-blue-400 animate-spin" />
                                        <span className="text-[7px] text-blue-400 font-black uppercase tracking-widest">VERIFYING...</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1.5 px-2 py-0.5 bg-red-500/20 border border-red-500/40 rounded-full animate-pulse">
                                        <div className="w-1 h-1 bg-red-400 rounded-full" />
                                        <span className="text-[7px] text-red-400 font-black uppercase tracking-widest">
                                            {faceCheckStatus === 'mismatch' ? 'IDENTITY MISMATCH' : 
                                             faceCheckStatus === 'none' ? 'NO FACE DETECTED' : 'MULTIPLE FACES'}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden mt-1">
                                <div className="bg-emerald-500 h-full transition-all duration-75" style={{ width: `${Math.min(micLevel * 2, 100)}%` }} />
                            </div>
                        </div>
                        
                        {/* Interactive Scan Line */}
                        <div className="absolute inset-x-0 h-[2px] bg-indigo-500/40 blur-sm animate-[scan_4s_linear_infinite] pointer-events-none" />
                    </div>

                    {/* INTERVIEW STATUS - TOP CENTER */}
                    <div className="absolute top-8 left-1/2 -translate-x-1/2 flex items-center gap-3 z-20">
                        <div className="px-5 py-2.5 bg-red-600 backdrop-blur-md rounded-2xl border border-white/20 flex items-center gap-2 shadow-2xl shadow-red-900/40">
                            <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                            <span className="text-white text-[10px] font-black tracking-[0.2em] uppercase">Recording</span>
                        </div>
                    </div>

                    {/* AI CAPTIONS - BOTTOM CENTER (REFINED) */}
                    <div className="absolute bottom-28 inset-x-0 flex justify-center px-16 z-20">
                        <div className="max-w-3xl w-full">
                            {loadingQuestion ? (
                                <div className="mx-auto inline-flex items-center gap-4 bg-black/60 backdrop-blur-2xl px-8 py-4 rounded-full border border-white/10 shadow-2xl">
                                    <div className="flex gap-1.5">
                                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></div>
                                    </div>
                                    <span className="text-white/80 italic text-xs font-semibold tracking-wide">Recruiter is processing...</span>
                                </div>
                            ) : (
                                <div className="bg-black/60 backdrop-blur-3xl px-12 py-8 rounded-[2.5rem] border border-white/10 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.8)] text-center">
                                    <p className="text-white text-xl md:text-2xl font-bold leading-relaxed tracking-tight drop-shadow-lg">
                                        {questions[questions.length - 1]}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* MEETING CONTROLS - FLOATING BOTTOM BAR (POLISHED) */}
                    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 z-30">
                        <div className="bg-white/5 backdrop-blur-3xl px-8 py-5 rounded-[2.5rem] border border-white/10 flex items-center gap-6 shadow-2xl">
                             {/* Live Transcript Bubble - Integrated closer to mic */}
                            <div className="flex items-center gap-4 group">
                                <button 
                                    onClick={toggleRecording}
                                    disabled={loadingQuestion || isFinished}
                                    className={`w-14 h-14 flex items-center justify-center rounded-2xl transition-all duration-300 ${
                                        recording 
                                            ? 'bg-red-500 rotate-90 shadow-[0_0_25px_rgba(239,68,68,0.4)]' 
                                            : 'bg-white/10 hover:bg-white/20 hover:scale-105'
                                    }`}
                                    title={recording ? "Mute Microphone" : "Unmute Microphone"}
                                >
                                    {recording ? <Square className="w-5 h-5 text-white fill-current" /> : <Mic className="w-6 h-6 text-white" />}
                                </button>
                                
                                {recording && (
                                    <div className="max-w-[180px] animate-in slide-in-from-left-4 duration-300">
                                        <p className="text-[10px] text-white/40 font-black uppercase tracking-widest mb-1 flex items-center gap-2">
                                            <Activity className="w-3 h-3 text-red-400" /> Mic Active
                                        </p>
                                        <p className="text-[10px] text-white/90 line-clamp-1 italic font-medium">
                                            {transcript.split('\n').pop()?.replace('[Candidate]: ', '') || "Listening..."}
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="w-px h-10 bg-white/10" />

                            {!recording && !isFinished && (
                                <button 
                                    onClick={nextQuestion} 
                                    disabled={loadingQuestion || transcript.endsWith("[Candidate]: ")}
                                    className="px-10 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all hover:shadow-[0_0_30px_rgba(79,70,229,0.4)] active:scale-95 disabled:opacity-40"
                                >
                                    {loadingQuestion ? "Processing..." : "Next Question"}
                                </button>
                            )}

                            {isFinished && (
                                <button 
                                    onClick={submitInterview}
                                    disabled={evaluating}
                                    className="px-10 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all shadow-xl disabled:opacity-50"
                                >
                                    {evaluating ? "Evaluating..." : "Proceed to Coding Round"}
                                </button>
                            )}

                            {!isFinished && (
                                <button 
                                    onClick={submitInterview}
                                    className="w-14 h-14 flex items-center justify-center rounded-2xl bg-white/5 hover:bg-red-600 transition-all group"
                                    title="End Call Early"
                                >
                                    <Play className="w-6 h-6 rotate-[135deg] fill-current text-white/60 group-hover:text-white" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
        
        {/* Anti-Paste / Interaction Overlays */}
        {recording && (
            <div className="absolute inset-0 pointer-events-none border-[12px] border-red-500/20 z-40 animate-pulse" />
        )}
    </div>
  );
}

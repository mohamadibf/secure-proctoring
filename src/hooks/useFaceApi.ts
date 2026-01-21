import { useState, useEffect, useRef, useCallback } from 'react';
import * as faceapi from 'face-api.js';

interface UseFaceApiOptions {
  onDetection?: (descriptor: Float32Array | null) => void;
  autoStart?: boolean;
}

interface UseFaceApiReturn {
  isLoading: boolean;
  isModelLoaded: boolean;
  error: string | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  captureDescriptor: () => Promise<Float32Array | null>;
  verifyFace: (storedDescriptor: number[]) => Promise<{ match: boolean; distance: number }>;
  isDetecting: boolean;
  faceDetected: boolean;
}

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';

export function useFaceApi(options: UseFaceApiOptions = {}): UseFaceApiReturn {
  const { onDetection, autoStart = false } = options;
  
  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);

  // Load face-api.js models
  const loadModels = useCallback(async () => {
    if (isModelLoaded) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      setIsModelLoaded(true);
    } catch (err) {
      setError('Erreur lors du chargement des modèles de reconnaissance faciale');
      console.error('Face-api models loading error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isModelLoaded]);

  // Start camera stream
  const startCamera = useCallback(async () => {
    if (!isModelLoaded) {
      await loadModels();
    }
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        await videoRef.current.play();
        setIsDetecting(true);
      }
    } catch (err) {
      setError('Impossible d\'accéder à la caméra. Vérifiez les permissions.');
      console.error('Camera access error:', err);
    }
  }, [isModelLoaded, loadModels]);

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setIsDetecting(false);
    setFaceDetected(false);
  }, []);

  // Capture face descriptor
  const captureDescriptor = useCallback(async (): Promise<Float32Array | null> => {
    if (!videoRef.current || !isModelLoaded) return null;
    
    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();
      
      if (detection) {
        return detection.descriptor;
      }
      return null;
    } catch (err) {
      console.error('Face capture error:', err);
      return null;
    }
  }, [isModelLoaded]);

  // Verify face against stored descriptor
  const verifyFace = useCallback(async (storedDescriptor: number[]): Promise<{ match: boolean; distance: number }> => {
    const currentDescriptor = await captureDescriptor();
    
    if (!currentDescriptor) {
      return { match: false, distance: 1 };
    }
    
    const storedFloat32 = new Float32Array(storedDescriptor);
    const distance = faceapi.euclideanDistance(currentDescriptor, storedFloat32);
    
    // Threshold for face matching (lower is stricter)
    const threshold = 0.6;
    
    return {
      match: distance < threshold,
      distance,
    };
  }, [captureDescriptor]);

  // Face detection loop
  useEffect(() => {
    if (!isDetecting || !videoRef.current || !canvasRef.current || !isModelLoaded) return;
    
    const detectFace = async () => {
      if (!videoRef.current || !canvasRef.current) return;
      
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks();
      
      const canvas = canvasRef.current;
      const video = videoRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (detection) {
          setFaceDetected(true);
          
          // Draw face detection box
          const { box } = detection.detection;
          ctx.strokeStyle = '#00D9C0';
          ctx.lineWidth = 3;
          ctx.strokeRect(box.x, box.y, box.width, box.height);
          
          // Draw landmarks
          const landmarks = detection.landmarks;
          ctx.fillStyle = '#00D9C0';
          landmarks.positions.forEach(point => {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 2, 0, 2 * Math.PI);
            ctx.fill();
          });
          
          if (onDetection) {
            const fullDetection = await faceapi
              .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
              .withFaceLandmarks()
              .withFaceDescriptor();
            
            onDetection(fullDetection?.descriptor || null);
          }
        } else {
          setFaceDetected(false);
          if (onDetection) {
            onDetection(null);
          }
        }
      }
      
      animationRef.current = requestAnimationFrame(detectFace);
    };
    
    detectFace();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isDetecting, isModelLoaded, onDetection]);

  // Auto-start camera
  useEffect(() => {
    if (autoStart) {
      loadModels().then(() => startCamera());
    }
    
    return () => {
      stopCamera();
    };
  }, [autoStart, loadModels, startCamera, stopCamera]);

  return {
    isLoading,
    isModelLoaded,
    error,
    videoRef,
    canvasRef,
    startCamera,
    stopCamera,
    captureDescriptor,
    verifyFace,
    isDetecting,
    faceDetected,
  };
}

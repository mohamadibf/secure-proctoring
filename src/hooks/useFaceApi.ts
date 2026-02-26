import { useState, useEffect, useRef, useCallback } from "react";
import * as faceapi from "face-api.js";

interface UseFaceApiOptions {
  onDetection?: (descriptor: Float32Array | null) => void;
  autoStart?: boolean;
}

type GazeDirection =
  | "center"
  | "left"
  | "right"
  | "up"
  | "down"
  | "away"
  | "unknown";

interface UseFaceApiReturn {
  isLoading: boolean;
  isModelLoaded: boolean;
  error: string | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  captureDescriptor: () => Promise<Float32Array | null>;
  verifyFace: (
    storedDescriptor: number[],
  ) => Promise<{ match: boolean; distance: number }>;
  isDetecting: boolean;
  faceDetected: boolean;
  faceCount: number;
  gazeDirection: GazeDirection;
  isLookingAway: boolean;
}

const MODEL_URL =
  "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/";

export function useFaceApi(options: UseFaceApiOptions = {}): UseFaceApiReturn {
  const { onDetection, autoStart = false } = options;

  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [faceCount, setFaceCount] = useState(0);
  const [gazeDirection, setGazeDirection] = useState<GazeDirection>("unknown");
  const [isLookingAway, setIsLookingAway] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);

  // Fonction pour calculer la direction du regard
  const calculateGazeDirection = useCallback(
    (landmarks: faceapi.FaceLandmarks68): GazeDirection => {
      // Points des yeux
      const leftEye = landmarks.getLeftEye();
      const rightEye = landmarks.getRightEye();
      const nose = landmarks.getNose();

      // Centre du visage (approximatif)
      const faceCenter = {
        x: (leftEye[0].x + rightEye[3].x) / 2,
        y: (leftEye[0].y + rightEye[3].y) / 2,
      };

      // Point du nez (bout)
      const noseTip = nose[3]; // Le bout du nez

      // Calculer le déplacement horizontal et vertical
      const horizontalOffset = noseTip.x - faceCenter.x;
      const verticalOffset = noseTip.y - faceCenter.y;

      // Seuils de détection (ajustables)
      const horizontalThreshold = 15;
      const verticalThreshold = 15;

      // Déterminer la direction
      if (
        Math.abs(horizontalOffset) < horizontalThreshold &&
        Math.abs(verticalOffset) < verticalThreshold
      ) {
        return "center";
      } else if (horizontalOffset > horizontalThreshold) {
        return "right"; // Personne regarde à sa droite (notre gauche)
      } else if (horizontalOffset < -horizontalThreshold) {
        return "left"; // Personne regarde à sa gauche (notre droite)
      } else if (verticalOffset > verticalThreshold) {
        return "down";
      } else if (verticalOffset < -verticalThreshold) {
        return "up";
      }

      return "unknown";
    },
    [],
  );

  // Load face-api.js models
  const loadModels = useCallback(async () => {
    if (isModelLoaded) return;

    setIsLoading(true);
    setError(null);

    try {
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      setIsModelLoaded(true);
    } catch (err) {
      setError(
        "Erreur lors du chargement des modèles de reconnaissance faciale",
      );
      console.error("Face-api models loading error:", err);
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
          facingMode: "user",
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        await videoRef.current.play();
        setIsDetecting(true);
      }
    } catch (err) {
      setError("Impossible d'accéder à la caméra. Vérifiez les permissions.");
      console.error("Camera access error:", err);
    }
  }, [isModelLoaded, loadModels]);

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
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
    setFaceCount(0);
    setGazeDirection("unknown");
    setIsLookingAway(false);
  }, []);

  // Capture face descriptor
  const captureDescriptor =
    useCallback(async (): Promise<Float32Array | null> => {
      if (!videoRef.current || !isModelLoaded) return null;

      try {
        const detection = await faceapi
          .detectSingleFace(
            videoRef.current,
            new faceapi.SsdMobilenetv1Options(),
          )
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (detection) {
          return detection.descriptor;
        }
        return null;
      } catch (err) {
        console.error("Face capture error:", err);
        return null;
      }
    }, [isModelLoaded]);

  // Verify face against stored descriptor
  const verifyFace = useCallback(
    async (
      storedDescriptor: number[],
    ): Promise<{ match: boolean; distance: number }> => {
      const currentDescriptor = await captureDescriptor();

      if (!currentDescriptor) {
        return { match: false, distance: 1 };
      }

      const storedFloat32 = new Float32Array(storedDescriptor);
      const distance = faceapi.euclideanDistance(
        currentDescriptor,
        storedFloat32,
      );

      // Threshold for face matching (lower is stricter)
      const threshold = 0.6;

      return {
        match: distance < threshold,
        distance,
      };
    },
    [captureDescriptor],
  );

  // Face detection loop - detects ALL faces
  useEffect(() => {
    if (
      !isDetecting ||
      !videoRef.current ||
      !canvasRef.current ||
      !isModelLoaded
    )
      return;

    const detectFace = async () => {
      if (!videoRef.current || !canvasRef.current) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      // Ensure video has valid dimensions before processing
      if (!video.videoWidth || !video.videoHeight) {
        return; // Video not ready yet
      }

      // Detect ALL faces instead of single face
      const detections = await faceapi
        .detectAllFaces(video, new faceapi.SsdMobilenetv1Options())
        .withFaceLandmarks();

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const numFaces = detections.length;
        setFaceCount(numFaces);
        setFaceDetected(numFaces > 0);

        if (numFaces > 0) {
          // Calculer la direction du regard pour le premier visage
          if (numFaces === 1) {
            const gaze = calculateGazeDirection(detections[0].landmarks);
            setGazeDirection(gaze);
            setIsLookingAway(gaze !== "center" && gaze !== "unknown");
          } else {
            setGazeDirection("unknown");
            setIsLookingAway(false);
          }

          detections.forEach((detection, index) => {
            // Draw face detection box
            const { box } = detection.detection;

            // Different colors based on number of faces
            if (numFaces === 1) {
              ctx.strokeStyle = "#00D9C0"; // Green for single face
            } else {
              ctx.strokeStyle = "#FF6B6B"; // Red for multiple faces
            }

            ctx.lineWidth = 3;
            ctx.strokeRect(box.x, box.y, box.width, box.height);

            // Add face number label for multiple faces
            if (numFaces > 1) {
              ctx.fillStyle = "#FF6B6B";
              ctx.font = "bold 16px sans-serif";
              ctx.fillText(`${index + 1}`, box.x + 5, box.y + 20);
            }

            // Draw landmarks
            const landmarks = detection.landmarks;
            ctx.fillStyle = numFaces === 1 ? "#00D9C0" : "#FF6B6B";
            landmarks.positions.forEach((point) => {
              ctx.beginPath();
              ctx.arc(point.x, point.y, 2, 0, 2 * Math.PI);
              ctx.fill();
            });
          });

          if (onDetection && numFaces === 1) {
            // Only return descriptor if exactly one face
            const fullDetection = await faceapi
              .detectSingleFace(video, new faceapi.SsdMobilenetv1Options())
              .withFaceLandmarks()
              .withFaceDescriptor();

            onDetection(fullDetection?.descriptor || null);
          } else if (onDetection) {
            onDetection(null);
          }
        } else {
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
    faceCount,
    gazeDirection,
    isLookingAway,
  };
}

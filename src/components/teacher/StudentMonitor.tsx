import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Camera, AlertTriangle, Users, Eye } from "lucide-react";

interface StudentMonitorProps {
  submissionId: string;
  studentName: string;
  onClose?: () => void;
}

interface Snapshot {
  id: string;
  snapshot_data: string;
  face_detected: boolean;
  face_count: number;
  created_at: string;
}

interface ProctoringEvent {
  id: string;
  event_type: string;
  severity: string;
  event_data: any;
  created_at: string;
}

export function StudentMonitor({
  submissionId,
  studentName,
  onClose,
}: StudentMonitorProps) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [events, setEvents] = useState<ProctoringEvent[]>([]);
  const [latestSnapshot, setLatestSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => {
    if (!submissionId) return;

    // Load initial data
    const loadData = async () => {
      // Load snapshots
      const { data: snapshotsData } = await supabase
        .from("proctoring_snapshots")
        .select("*")
        .eq("submission_id", submissionId)
        .order("created_at", { ascending: false })
        .limit(10);

      if (snapshotsData && snapshotsData.length > 0) {
        setSnapshots(snapshotsData);
        setLatestSnapshot(snapshotsData[0]);
      }

      // Load events
      const { data: eventsData } = await supabase
        .from("proctoring_events")
        .select("*")
        .eq("submission_id", submissionId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (eventsData) {
        setEvents(eventsData);
      }
    };

    loadData();

    // Subscribe to new snapshots
    const snapshotsChannel = supabase
      .channel(`snapshots_${submissionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "proctoring_snapshots",
          filter: `submission_id=eq.${submissionId}`,
        },
        (payload) => {
          const newSnapshot = payload.new as Snapshot;
          setLatestSnapshot(newSnapshot);
          setSnapshots((prev) => [newSnapshot, ...prev].slice(0, 10));
        },
      )
      .subscribe();

    // Subscribe to new events
    const eventsChannel = supabase
      .channel(`events_${submissionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "proctoring_events",
          filter: `submission_id=eq.${submissionId}`,
        },
        (payload) => {
          const newEvent = payload.new as ProctoringEvent;
          setEvents((prev) => [newEvent, ...prev].slice(0, 20));
        },
      )
      .subscribe();

    return () => {
      snapshotsChannel.unsubscribe();
      eventsChannel.unsubscribe();
    };
  }, [submissionId]);

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case "multiple_faces":
        return <Users className="w-4 h-4" />;
      case "face_not_detected":
        return <Camera className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  const getEventDescription = (event: ProctoringEvent): string => {
    switch (event.event_type) {
      case "tab_switch":
        return `Changement d'onglet (${event.event_data?.count || 1})`;
      case "window_blur":
        return "Perte de focus";
      case "face_not_detected":
        return "Visage non détecté";
      case "multiple_faces":
        return `${event.event_data?.face_count || 2} personnes`;
      case "gaze_away":
        return `Regard ${event.event_data?.direction || "détourné"}`;
      case "voice_detected":
        return `Voix (${event.event_data?.volume || 0}%)`;
      default:
        return event.event_type;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">{studentName}</h3>
        {onClose && (
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fermer
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live Feed */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Camera className="w-4 h-4" />
              Flux Vidéo
            </CardTitle>
          </CardHeader>
          <CardContent>
            {latestSnapshot ? (
              <div className="space-y-2">
                <div className="relative">
                  <img
                    src={latestSnapshot.snapshot_data}
                    alt="Student webcam"
                    className="w-full rounded-lg border border-border"
                  />
                  <div className="absolute top-2 right-2 flex gap-2">
                    {latestSnapshot.face_detected ? (
                      <Badge variant="default" className="text-xs">
                        <Eye className="w-3 h-3 mr-1" />
                        {latestSnapshot.face_count} visage(s)
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="text-xs">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Aucun visage
                      </Badge>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  Dernière capture:{" "}
                  {new Date(latestSnapshot.created_at).toLocaleTimeString(
                    "fr-FR",
                  )}
                </p>
              </div>
            ) : (
              <div className="aspect-video bg-secondary rounded-lg flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">En attente de flux vidéo...</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Events */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Événements Récents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="flex items-start gap-2 p-2 rounded-lg bg-secondary/50"
                >
                  <div
                    className={`p-1 rounded ${
                      event.severity === "critical"
                        ? "bg-destructive/20 text-destructive"
                        : event.severity === "warning"
                          ? "bg-warning/20 text-warning"
                          : "bg-primary/20 text-primary"
                    }`}
                  >
                    {getEventIcon(event.event_type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {getEventDescription(event)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(event.created_at).toLocaleTimeString("fr-FR")}
                    </p>
                  </div>
                  <Badge
                    variant={
                      event.severity === "critical" ? "destructive" : "outline"
                    }
                    className="text-xs"
                  >
                    {event.severity}
                  </Badge>
                </div>
              ))}

              {events.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <p className="text-sm">Aucun événement</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Snapshot History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Historique des Captures</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-5 gap-2">
            {snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="relative group cursor-pointer"
                onClick={() => setLatestSnapshot(snapshot)}
              >
                <img
                  src={snapshot.snapshot_data}
                  alt="Snapshot"
                  className="w-full aspect-video object-cover rounded border border-border group-hover:border-primary transition-colors"
                />
                {!snapshot.face_detected && (
                  <div className="absolute inset-0 bg-destructive/20 rounded flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4 text-destructive" />
                  </div>
                )}
              </div>
            ))}

            {snapshots.length === 0 && (
              <div className="col-span-5 text-center py-4 text-muted-foreground">
                <p className="text-sm">Aucune capture disponible</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

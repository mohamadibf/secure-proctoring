import { motion } from "framer-motion";
import {
  Shield,
  Camera,
  Mic,
  Lock,
  Users,
  BarChart3,
  Clock,
  FileText,
  Fingerprint,
  Monitor,
  Cpu,
  Mail,
} from "lucide-react";

const features = [
  {
    icon: Fingerprint,
    title: "Authentification Biométrique",
    description:
      "Reconnaissance faciale avancée avec détection de vivacité pour garantir l'identité de chaque candidat.",
    color: "primary",
  },
  {
    icon: Camera,
    title: "Surveillance Vidéo IA",
    description:
      "Analyse en temps réel des flux vidéo pour repérer détournement du regard, absence, présence de tiers et objets interdits.",
    color: "accent",
  },
  {
    icon: Mic,
    title: "Analyse Audio",
    description:
      "Détection des voix, chuchotements et bruits suspects pour identifier l'assistance externe.",
    color: "primary",
  },
  {
    icon: Lock,
    title: "Safe Exam Browser",
    description:
      "Environnement d'examen verrouillé avec blocage des raccourcis, multitâche et copier-coller. Isolation totale de l'application.",
    color: "accent",
  },
  {
    icon: FileText,
    title: "Multi-Types d'Épreuves",
    description:
      "Support complet pour QCM, questions ouvertes, et évaluations mixtes avec interface adaptée à chaque format.",
    color: "primary",
  },
  {
    icon: Clock,
    title: "Gestion du Temps",
    description:
      "Chronomètre intégré avec sauvegarde automatique périodique des réponses pour éviter toute perte de données.",
    color: "accent",
  },
  {
    icon: Users,
    title: "Supervision en Direct",
    description:
      "Tableau de bord enseignant avec vue en temps réel du statut de chaque candidat et alertes instantanées.",
    color: "primary",
  },
  {
    icon: BarChart3,
    title: "Rapports Détaillés",
    description:
      "Génération automatique de rapports de surveillance avec horodatage, captures et extraits vidéo comme preuves.",
    color: "accent",
  },
  {
    icon: Monitor,
    title: "Alertes Navigation & Système",
    description:
      "Alerte immédiate sur les changements d'onglet, copier-coller, captures ou partages d'écran non autorisés.",
    color: "primary",
  },
  {
    icon: Cpu,
    title: "Intégrité Numérique 2026",
    description:
      "Détection de l'usage d'IA générative en arrière-plan et validation biométrique continue pendant l'examen.",
    color: "accent",
  },
  {
    icon: Mail,
    title: "Rappels Email Automatisés",
    description:
      "Notifications programmées aux étudiants avant l'épreuve avec lien d'accès sécurisé et consignes clés.",
    color: "primary",
  },
];

const FeaturesSection = () => {
  return (
    <section
      id="features"
      className="py-24 bg-gradient-to-b from-background to-secondary/20"
    >
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent mb-6">
            <Shield className="w-4 h-4" />
            <span className="text-sm font-medium">
              Fonctionnalités Avancées
            </span>
          </div>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-6">
            Tout ce dont vous avez besoin pour des{" "}
            <span className="text-gradient">examens sécurisés</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            Une suite complète d'outils de surveillance et de gestion pour
            garantir l'intégrité académique de vos évaluations en ligne.
          </p>
        </motion.div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="group"
            >
              <div className="h-full bg-card rounded-2xl p-6 border border-border hover:border-primary/30 transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 transition-transform group-hover:scale-110 ${
                    feature.color === "primary"
                      ? "bg-primary/10 text-primary"
                      : "bg-accent/10 text-accent"
                  }`}
                >
                  <feature.icon className="w-6 h-6" />
                </div>
                <h3 className="font-display font-semibold text-lg text-foreground mb-3">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;

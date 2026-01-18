import { motion } from "framer-motion";
import { UserCheck, Play, Shield, FileCheck } from "lucide-react";

const steps = [
  {
    step: "01",
    icon: UserCheck,
    title: "Authentification",
    description: "L'étudiant se connecte avec ses identifiants puis vérifie son identité par reconnaissance faciale avec détection de vivacité.",
    color: "primary",
  },
  {
    step: "02",
    icon: Play,
    title: "Initialisation",
    description: "Vérification technique (webcam, micro, connexion), téléchargement du fichier SEB et lancement de l'environnement sécurisé.",
    color: "accent",
  },
  {
    step: "03",
    icon: Shield,
    title: "Surveillance",
    description: "Analyse IA en temps réel des flux vidéo et audio. Détection automatique des anomalies avec génération d'alertes graduées.",
    color: "primary",
  },
  {
    step: "04",
    icon: FileCheck,
    title: "Rapport",
    description: "Archivage sécurisé des preuves, génération automatique du rapport de surveillance et correction des réponses.",
    color: "accent",
  },
];

const HowItWorksSection = () => {
  return (
    <section id="how-it-works" className="py-24 bg-gradient-to-b from-secondary/20 to-background">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-6">
            <Play className="w-4 h-4" />
            <span className="text-sm font-medium">Processus Simplifié</span>
          </div>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-6">
            Comment ça <span className="text-gradient">fonctionne</span> ?
          </h2>
          <p className="text-muted-foreground text-lg">
            Un processus en 4 étapes simples pour des examens surveillés, 
            du début à la fin.
          </p>
        </motion.div>

        {/* Steps */}
        <div className="relative">
          {/* Connection Line */}
          <div className="hidden lg:block absolute top-1/2 left-0 right-0 h-0.5 bg-gradient-to-r from-primary via-accent to-primary -translate-y-1/2" />

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, index) => (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.15 }}
                className="relative"
              >
                <div className="bg-card rounded-2xl p-6 border border-border shadow-lg hover:shadow-xl transition-shadow relative z-10">
                  {/* Step Number */}
                  <div className="absolute -top-4 left-6">
                    <span 
                      className={`font-display text-5xl font-bold opacity-20 ${
                        step.color === "primary" ? "text-primary" : "text-accent"
                      }`}
                    >
                      {step.step}
                    </span>
                  </div>

                  {/* Icon */}
                  <div 
                    className={`w-14 h-14 rounded-xl flex items-center justify-center mb-5 mt-4 ${
                      step.color === "primary" 
                        ? "bg-primary/10 text-primary" 
                        : "bg-accent/10 text-accent"
                    }`}
                  >
                    <step.icon className="w-7 h-7" />
                  </div>

                  <h3 className="font-display font-semibold text-xl text-foreground mb-3">
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {step.description}
                  </p>
                </div>

                {/* Connector Dot */}
                {index < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 w-8 h-8 -translate-y-1/2 z-20">
                    <div 
                      className={`w-4 h-4 rounded-full mx-auto ${
                        step.color === "primary" ? "bg-primary" : "bg-accent"
                      }`}
                    />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;

import { motion } from "framer-motion";
import { Shield, Lock, Eye, Database, Key, Server, CheckCircle2 } from "lucide-react";

const securityFeatures = [
  {
    icon: Lock,
    title: "Chiffrement E2E",
    description: "Tous les flux vidéo et données sont chiffrés de bout en bout avec TLS 1.3",
  },
  {
    icon: Database,
    title: "Isolation Multi-Tenant",
    description: "Schémas PostgreSQL séparés par université garantissant l'étanchéité des données",
  },
  {
    icon: Key,
    title: "JWT & RBAC",
    description: "Tokens de courte durée (15 min) et contrôle d'accès basé sur les rôles",
  },
  {
    icon: Server,
    title: "Infrastructure Cloud",
    description: "Hébergement sur Neon.tech et AWS S3 avec réplication et backups automatiques",
  },
];

const complianceItems = [
  "Conformité RGPD",
  "Consentement granulaire",
  "Minimisation des données",
  "Droit à l'effacement",
  "Logs immuables",
  "Auditabilité complète",
];

const SecuritySection = () => {
  return (
    <section id="security" className="py-24 bg-navy relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-72 h-72 bg-accent rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Left Content */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/20 text-primary-foreground mb-6">
              <Shield className="w-4 h-4" />
              <span className="text-sm font-medium">Sécurité de Niveau Entreprise</span>
            </div>

            <h2 className="font-display text-3xl md:text-4xl font-bold text-primary-foreground mb-6">
              Protection des données{" "}
              <span className="text-cyan-light">académiques</span> et{" "}
              <span className="text-cyan-light">personnelles</span>
            </h2>

            <p className="text-primary-foreground/80 text-lg mb-8">
              Notre architecture repose sur les meilleures pratiques de sécurité 
              avec une approche Zero-Trust, garantissant la confidentialité et 
              l'intégrité des données à chaque niveau.
            </p>

            {/* Security Features */}
            <div className="grid sm:grid-cols-2 gap-4 mb-8">
              {securityFeatures.map((feature, index) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-white/5 backdrop-blur-sm rounded-xl p-4 border border-white/10"
                >
                  <feature.icon className="w-8 h-8 text-cyan-light mb-3" />
                  <h3 className="font-semibold text-primary-foreground mb-1">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-primary-foreground/70">
                    {feature.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Right Content - STRIDE Framework */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-white/10">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center">
                  <Eye className="w-6 h-6 text-accent" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-xl text-primary-foreground">
                    Framework STRIDE
                  </h3>
                  <p className="text-sm text-primary-foreground/70">
                    Protection multi-couche contre les menaces
                  </p>
                </div>
              </div>

              <div className="space-y-3 mb-8">
                {[
                  { threat: "Spoofing", solution: "MFA + Reconnaissance faciale" },
                  { threat: "Tampering", solution: "Chiffrement E2E + Validation serveur" },
                  { threat: "Repudiation", solution: "Logs immuables horodatés" },
                  { threat: "Info Disclosure", solution: "RBAC + Isolation des schémas" },
                  { threat: "DoS", solution: "Rate limiting + CDN" },
                  { threat: "Elevation", solution: "Zero-Trust + Tokens courts" },
                ].map((item, index) => (
                  <motion.div
                    key={item.threat}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.3 + index * 0.05 }}
                    className="flex items-center justify-between py-2 border-b border-white/10 last:border-0"
                  >
                    <span className="text-primary-foreground/80 font-medium">
                      {item.threat}
                    </span>
                    <span className="text-sm text-cyan-light">
                      {item.solution}
                    </span>
                  </motion.div>
                ))}
              </div>

              {/* Compliance */}
              <div className="pt-6 border-t border-white/10">
                <h4 className="text-sm font-semibold text-primary-foreground mb-4">
                  Gouvernance & Conformité
                </h4>
                <div className="flex flex-wrap gap-2">
                  {complianceItems.map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent/20 text-sm text-cyan-light"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default SecuritySection;

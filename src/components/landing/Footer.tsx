import { Shield } from "lucide-react";
import { Link } from "react-router-dom";

const Footer = () => {
  const currentYear = new Date().getFullYear();

  const footerLinks = {
    product: [
      { label: "Fonctionnalités", href: "#features" },
      { label: "Sécurité", href: "#security" },
      { label: "Tarification", href: "#" },
      { label: "Documentation", href: "#" },
    ],
    company: [
      { label: "À propos", href: "#" },
      { label: "Carrières", href: "#" },
      { label: "Partenaires", href: "#" },
      { label: "Contact", href: "#contact" },
    ],
    legal: [
      { label: "Confidentialité", href: "#" },
      { label: "CGU", href: "#" },
      { label: "RGPD", href: "#" },
      { label: "Cookies", href: "#" },
    ],
  };

  return (
    <footer className="bg-navy pt-16 pb-8">
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-12 mb-12">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl gradient-hero flex items-center justify-center">
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-xl text-primary-foreground">
                SecureExam Suite
              </span>
            </Link>
            <p className="text-primary-foreground/70 mb-6 max-w-sm">
              La plateforme de proctoring nouvelle génération pour des examens 
              universitaires sécurisés et intègres.
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-primary-foreground/50">Propulsé par</span>
              <span className="text-sm font-medium text-cyan-light">ESMT • UCAD • UNZ</span>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-semibold text-primary-foreground mb-4">Produit</h4>
            <ul className="space-y-3">
              {footerLinks.product.map((link) => (
                <li key={link.label}>
                  <a 
                    href={link.href}
                    className="text-primary-foreground/70 hover:text-primary-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-primary-foreground mb-4">Entreprise</h4>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.label}>
                  <a 
                    href={link.href}
                    className="text-primary-foreground/70 hover:text-primary-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-primary-foreground mb-4">Légal</h4>
            <ul className="space-y-3">
              {footerLinks.legal.map((link) => (
                <li key={link.label}>
                  <a 
                    href={link.href}
                    className="text-primary-foreground/70 hover:text-primary-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-primary-foreground/50">
              © {currentYear} SecureExam Suite. Tous droits réservés.
            </p>
            <div className="flex items-center gap-6">
              <span className="text-sm text-primary-foreground/50">
                Développé avec ❤️ par Joseph El-Rich Koffi KOSSOU
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

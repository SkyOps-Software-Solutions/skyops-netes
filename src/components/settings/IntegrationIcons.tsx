import React from 'react';
import { IntegrationProviderId } from '../../types/integrations';

interface IntegrationIconProps {
  provider: IntegrationProviderId;
  className?: string;
}

export const IntegrationIcon: React.FC<IntegrationIconProps> = ({ provider, className = 'w-6 h-6' }) => {
  switch (provider) {
    case 'aws':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="AWS">
          <path d="M7.2 12.6c-.7 0-1.1-.4-1.1-1v-.2c0-.7.5-1.1 1.4-1.1.4 0 .8.1 1.2.2v1.2c-.3.5-.8.9-1.5.9Zm2.6.8V9.2c0-1.1-.8-1.7-2.2-1.7-.9 0-1.8.2-2.4.6l.5 1c.5-.3 1.1-.5 1.7-.5.7 0 1.1.3 1.1.9v.3c-.4-.1-.9-.2-1.4-.2-1.5 0-2.4.7-2.4 1.9v.2c0 1.2.8 1.9 2 1.9.8 0 1.5-.3 1.9-.9l.2.7h1Z" fill="#F9FAFB" />
          <path d="M12.3 13.4h1.3l1.1-4.1 1.1 4.1h1.3l1.6-5.7h-1.3l-.9 4.2-1.1-4.2h-1.2l-1.1 4.2-.9-4.2h-1.4l1.5 5.7Z" fill="#F9FAFB" />
          <path d="M4.3 16.5c2.9 2.1 7.1 3.1 11.4 2.4 1.8-.3 3.4-.9 4.7-1.7.4-.2.1-.7-.3-.5-1.5.6-3.2 1.1-4.9 1.3-3.9.4-7.7-.4-10.4-2-.3-.2-.7.2-.5.5Z" fill="#FF9900" />
          <path d="M19.8 15.6c-.4-.5-2.4-.2-3.3-.1-.3 0-.3-.2-.1-.4 1.6-1.1 4.3-.8 4.6-.4.3.4-.1 3-1.6 4.3-.2.2-.4.1-.3-.2.3-.9 1-2.8.7-3.2Z" fill="#FF9900" />
        </svg>
      );

    case 'gcp':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Google Cloud">
          <path d="M12 6.2a4.6 4.6 0 0 1 4.3 3.1l2.8-1.7A7.8 7.8 0 0 0 4.6 9.8l3.1 1.5A4.6 4.6 0 0 1 12 6.2Z" fill="#EA4335" />
          <path d="M16.3 9.3h1.2a3.9 3.9 0 0 1 0 7.8H12v3.1h5.5a7 7 0 0 0 1.6-13.8l-2.8 2.9Z" fill="#4285F4" />
          <path d="M7.5 17.1h4.5v3.1H7.5a5.5 5.5 0 0 1-5-7.7l2.9 1.3a2.4 2.4 0 0 0 2.1 3.3Z" fill="#34A853" />
          <path d="M7.7 11.3 4.6 9.8A5.5 5.5 0 0 0 2.5 12.5l2.9 1.3a2.4 2.4 0 0 1 2.3-2.5Z" fill="#FBBC05" />
        </svg>
      );

    case 'azure':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Microsoft Azure">
          <path d="M13.2 3.5 6.4 17.7H2.5L9.7 5.2l3.5-1.7Z" fill="#38BDF8" />
          <path d="M13.7 4.2 10.6 13l5.5 4.9-8.8 1.6h14.2L13.7 4.2Z" fill="#0284C7" />
        </svg>
      );

    case 'github':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-label="GitHub">
          <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.475 2 2 6.475 2 12a9.997 9.997 0 0 0 6.838 9.488c.5.087.687-.213.687-.475 0-.238-.012-1.025-.012-1.863-2.513.463-3.163-.612-3.363-1.175-.112-.287-.6-1.175-1.025-1.412-.35-.188-.85-.65-.012-.663.787-.012 1.35.725 1.537 1.025.9 1.512 2.338 1.087 2.913.825.087-.65.35-1.087.637-1.337-2.225-.25-4.55-1.113-4.55-4.938 0-1.087.388-1.987 1.025-2.687-.1-.25-.45-1.275.1-2.65 0 0 .838-.263 2.75 1.025a9.42 9.42 0 0 1 5 0c1.913-1.3 2.75-1.025 2.75-1.025.55 1.375.2 2.4.1 2.65.638.7 1.025 1.587 1.025 2.687 0 3.838-2.337 4.688-4.562 4.938.362.312.675.912.675 1.85 0 1.337-.013 2.412-.013 2.75 0 .262.188.574.688.474A10.017 10.017 0 0 0 22 12c0-5.525-4.475-10-10-10Z" className="text-zinc-100" />
        </svg>
      );

    case 'gitlab':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="GitLab">
          <path d="m12 21 3.7-11.3H8.3L12 21Z" fill="#E24329" />
          <path d="M12 21 8.3 9.7H3.1L12 21Z" fill="#FC6D26" />
          <path d="M3.1 9.7 2 13.1a.8.8 0 0 0 .3.9L12 21 3.1 9.7Z" fill="#FCA326" />
          <path d="M3.1 9.7h5.2L6.1 2.9a.4.4 0 0 0-.7 0L3.1 9.7Z" fill="#E24329" />
          <path d="M12 21l3.7-11.3h5.2L12 21Z" fill="#FC6D26" />
          <path d="m20.9 9.7 1.1 3.4a.8.8 0 0 1-.3.9L12 21l8.9-11.3Z" fill="#FCA326" />
          <path d="M20.9 9.7h-5.2l2.2-6.8a.4.4 0 0 1 .7 0l2.3 6.8Z" fill="#E24329" />
        </svg>
      );

    case 'bitbucket':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Bitbucket">
          <path d="M3.2 4.5a.7.7 0 0 0-.7.8l2.5 14.3a.9.9 0 0 0 .9.7h12.3a.7.7 0 0 0 .7-.6l2.6-14.4a.7.7 0 0 0-.7-.8H3.2Zm10.7 10.6h-3.8l-1-5.2h5.8l-1 5.2Z" fill="#2684FF" />
        </svg>
      );

    case 'jenkins':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Jenkins">
          <circle cx="12" cy="12" r="9.5" fill="#D33833" opacity="0.2" stroke="#D33833" strokeWidth="1.4" />
          <circle cx="12" cy="9.2" r="3.4" fill="#FDE68A" />
          <path d="M8.6 8.3c0-2 1.5-3.4 3.4-3.4s3.4 1.4 3.4 3.4" stroke="#18181B" strokeWidth="1.5" />
          <path d="M7.5 18.2c.4-2.8 2.2-4.2 4.5-4.2s4.1 1.4 4.5 4.2" fill="#27272A" stroke="#F4F4F5" strokeWidth="1" />
          <path d="m10.8 14.5 1.2 1.3 1.2-1.3" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'github_actions':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="GitHub Actions">
          <circle cx="7" cy="7" r="3" stroke="#38BDF8" strokeWidth="1.8" />
          <circle cx="17" cy="7" r="3" stroke="#38BDF8" strokeWidth="1.8" />
          <circle cx="12" cy="17" r="3" fill="#38BDF8" />
          <path d="M7 10v2.5c0 1.4 1.1 2.5 2.5 2.5H10m7-5v2.5c0 1.4-1.1 2.5-2.5 2.5H14" stroke="#7DD3FC" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'gitlab_cicd':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="GitLab CI/CD">
          <path d="M4 12a8 8 0 0 1 13.7-5.6" stroke="#FC6D26" strokeWidth="2" strokeLinecap="round" />
          <path d="M20 12a8 8 0 0 1-13.7 5.6" stroke="#FCA326" strokeWidth="2" strokeLinecap="round" />
          <path d="m10.5 9.5 4.5 2.5-4.5 2.5v-5Z" fill="#E24329" />
        </svg>
      );

    case 'argocd':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Argo CD">
          <circle cx="12" cy="12" r="8.5" fill="#F97316" fillOpacity="0.18" stroke="#FB923C" strokeWidth="1.6" />
          <circle cx="10" cy="10.5" r="1.3" fill="#F8FAFC" />
          <circle cx="14" cy="10.5" r="1.3" fill="#F8FAFC" />
          <path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2" stroke="#FB923C" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5 12c-1.3 0-2 .8-2 2M19 12c1.3 0 2 .8 2 2" stroke="#FB923C" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'azure_devops':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Azure DevOps">
          <path d="m20 5-8-2.3-4.3 3.2-4.2 1.5v7.2l3.4 2.7v-7.7L16.5 7l-1.5 10.6-6.2 1.9L12 21l8-2.7V5Z" fill="#0EA5E9" />
        </svg>
      );

    case 'docker':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Docker">
          <path d="M5 10.5h2.5V13H5v-2.5Zm3.2 0h2.5V13H8.2v-2.5Zm3.2 0h2.5V13h-2.5v-2.5Zm-3.2-3.1h2.5v2.5H8.2V7.4Zm3.2 0h2.5v2.5h-2.5V7.4Zm3.2 3.1h2.5V13h-2.5v-2.5Z" fill="#38BDF8" />
          <path d="M3 13.8h15.6c1.2 0 2.3-.6 2.9-1.6-.6-.4-1.4-.5-2.1-.3-.1-1-.7-1.9-1.6-2.4-.6.7-.8 1.7-.5 2.6-.5.3-1.1.4-1.7.4H3c0 3.7 2.8 6.5 7.4 6.5 4.8 0 8.5-2.4 10-6.2" stroke="#0EA5E9" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'terraform':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Terraform">
          <path d="m3.5 4.5 5.1 2.9v5.9L3.5 10.4V4.5Z" fill="#7C3AED" />
          <path d="m9.5 7.9 5.1 2.9v5.9l-5.1-2.9V7.9Z" fill="#8B5CF6" />
          <path d="m15.5 7.9 5-2.9v5.9l-5 2.9V7.9Z" fill="#6D28D9" />
          <path d="m9.5 14.5 5.1 2.9v5.1l-5.1-2.9v-5.1Z" fill="#8B5CF6" />
        </svg>
      );

    case 'helm':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Helm">
          <circle cx="12" cy="12" r="5.8" stroke="#60A5FA" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2" fill="#60A5FA" />
          <path d="M12 2.8v3.4M12 17.8v3.4M2.8 12h3.4M17.8 12h3.4M5.5 5.5l2.4 2.4M16.1 16.1l2.4 2.4M18.5 5.5l-2.4 2.4M7.9 16.1l-2.4 2.4" stroke="#93C5FD" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'prometheus':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Prometheus">
          <circle cx="12" cy="12" r="9" stroke="#F97316" strokeWidth="1.7" />
          <path d="M8.5 16.5h7M9.5 19h5M12 5.5c-2.2 2.4-2.5 5-1.1 7.2-.8-.3-1.4-1-1.6-1.9-1.2 1.7-.7 4.2 1.2 4.9h3c1.9-.7 2.4-3.2 1.2-4.9-.2.9-.8 1.6-1.6 1.9 1.4-2.2 1.1-4.8-1.1-7.2Z" fill="#FB923C" />
        </svg>
      );

    case 'grafana':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Grafana">
          <path d="M12 4.5a7.5 7.5 0 1 0 7.5 7.5c0-2.1-.9-3.9-2.3-5.2" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 7.5a4.5 4.5 0 1 0 4.5 4.5" stroke="#FB923C" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="12" r="1.7" fill="#FDBA74" />
          <path d="m12 3 1 2M18.4 5.6l-1 1.6M21 12h-2" stroke="#F97316" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'datadog':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="Datadog">
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="#7C3AED" fillOpacity="0.22" stroke="#A855F7" strokeWidth="1.5" />
          <path d="m8 9 2-2 2 1.3L14 7l2 2-.6 3.5L12 16l-3.4-3.5L8 9Z" fill="#C084FC" />
          <circle cx="10.4" cy="11" r="0.8" fill="#18181B" />
          <circle cx="13.6" cy="11" r="0.8" fill="#18181B" />
        </svg>
      );

    case 'new_relic':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="New Relic">
          <path d="M12 3.2 19.6 7.6v8.8L12 20.8l-7.6-4.4V7.6L12 3.2Z" stroke="#10B981" strokeWidth="1.8" />
          <path d="M12 3.2V12l7.6 4.4M12 12 4.4 16.4" stroke="#34D399" strokeWidth="1.6" />
        </svg>
      );

    case 'hashicorp_vault':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-label="HashiCorp Vault">
          <path d="M3.5 4.5h17L12 20.5 3.5 4.5Z" stroke="#FACC15" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="12" cy="9.5" r="1.3" fill="#FDE047" />
          <path d="M12 10.8v3.2" stroke="#FDE047" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
};

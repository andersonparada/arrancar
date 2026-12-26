import type { ConfiguracionPorRevisar } from './core/composables/plataforma/configuraciones-por-revisar';

/**
 * Pasos del alta que cruzan dos módulos y por eso no son de ninguno: la guía solo los nombra si la cuenta tiene todos.
 * No llevan variable de configuración.
 */
export const PASOS_ENTRE_MODULOS: ConfiguracionPorRevisar[] = [
  {
    claves: [],
    modulos: ['cultivos', 'planilla'],
    texto: 'Antes de crear labores, el dueño pulsa «Traer las labores de Cultivos» en Labores y precios.',
  },
];

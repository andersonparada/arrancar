import type { UnwrapNestedRefs } from 'vue';
import type { usarCapturaDeActividad } from './usar-captura-de-actividad';

/** Lo que devuelve `usarCapturaDeActividad` con sus referencias ya abiertas, para pasárselo a un componente. */
export type CapturaDeActividadDesenvuelta = UnwrapNestedRefs<ReturnType<typeof usarCapturaDeActividad>>;

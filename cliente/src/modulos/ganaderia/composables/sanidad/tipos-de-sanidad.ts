import type { UnwrapNestedRefs } from 'vue';
import type { usarCapturaDeSanidad } from './usar-captura-de-sanidad';

/** Lo que devuelve `usarCapturaDeSanidad` con sus referencias ya abiertas, para pasárselo a un componente. */
export type CapturaDeSanidadDesenvuelta = UnwrapNestedRefs<ReturnType<typeof usarCapturaDeSanidad>>;

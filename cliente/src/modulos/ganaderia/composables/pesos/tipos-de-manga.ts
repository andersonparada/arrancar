import type { UnwrapNestedRefs } from 'vue';
import type { usarCapturaDeManga } from './usar-captura-de-manga';

/** Lo que devuelve `usarCapturaDeManga` con sus referencias ya abiertas, para pasárselo a un componente. */
export type CapturaDeMangaDesenvuelta = UnwrapNestedRefs<ReturnType<typeof usarCapturaDeManga>>;

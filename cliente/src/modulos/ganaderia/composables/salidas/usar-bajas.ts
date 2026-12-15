import { apiBajas, type TipoDeBaja } from '../../servicios/bajas.api';
import { usarListaDeSalidas } from './usar-lista-de-salidas';

/** La lista de bajas, con filtro por cómo salió el animal y «solo sin soporte» (también desde Pendientes). */
export const usarBajas = (soloSinSoporte = false) =>
  usarListaDeSalidas({
    permisoVer: 'ganaderia.bajas.ver',
    extras: { tipo: null as TipoDeBaja | null, sinSoporte: soloSinSoporte },
    listar: (consulta, extras) =>
      apiBajas.listar({ ...consulta, tipo: extras.tipo ?? undefined, sinSoporte: extras.sinSoporte || undefined }),
    siFalla: 'No se pudieron cargar las bajas.',
  });

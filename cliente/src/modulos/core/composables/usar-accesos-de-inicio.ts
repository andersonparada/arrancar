import { computed } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { usarSesion } from '../almacenes/sesion';
import { accesosDeInicio } from '../menu/accesos-de-inicio';

/** Las pantallas de la persona, repartidas para Inicio. */
export function usarAccesosDeInicio() {
  const sesion = usarSesion();
  return computed(() => {
    const filtro = {
      moduloActivo: sesion.moduloActivo,
      puede: sesion.puede,
      funcionEncendida: sesion.funcionEncendida,
      config: sesion.config,
      esSuperacceso: sesion.esSuperacceso,
    };
    return accesosDeInicio(modulosCliente, filtro);
  });
}

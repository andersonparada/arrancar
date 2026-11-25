import { AnotarFelDeSalidaEspecial } from '../aplicacion/casos-uso/movimientos/anotar-fel-de-salida-especial.js';
import { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import {
  RegistrarSalidaEspecial,
  type DependenciasDeSalidasEspeciales,
} from '../aplicacion/casos-uso/movimientos/registrar-salida-especial.js';
import { sinCorrecciones } from '../aplicacion/casos-uso/ajustes/guardia-de-correcciones.js';
import { SalidasEspecialesControlador } from '../http/salidas-especiales.controlador.js';
import { rutasSalidasEspeciales } from '../http/salidas-especiales.rutas.js';
import { ConsultasDeCorreccionesDrizzle } from '../infraestructura/persistencia/consultas-de-correcciones.drizzle.js';
import { DatosFiscalesParaIvaDrizzle } from '../infraestructura/persistencia/datos-fiscales-para-iva.drizzle.js';
import { dependenciasDelKardex } from './movimientos.js';

/** Raíz de composición de las salidas especiales (retiro del dueño, donación y muestra). */
export function rutasDeSalidasEspeciales() {
  const dependencias: DependenciasDeSalidasEspeciales = {
    ...dependenciasDelKardex(),
    fiscal: new DatosFiscalesParaIvaDrizzle(),
  };
  return rutasSalidasEspeciales(
    new SalidasEspecialesControlador({
      registrar: new RegistrarSalidaEspecial(dependencias),
      anotarFel: new AnotarFelDeSalidaEspecial(dependencias),
      anular: new AnularDocumento(
        dependencias,
        'salida_especial',
        sinCorrecciones(new ConsultasDeCorreccionesDrizzle()),
      ),
    }),
  );
}

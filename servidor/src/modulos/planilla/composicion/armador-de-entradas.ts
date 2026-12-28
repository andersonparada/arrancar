import { ArmadorDeEntradas } from '../aplicacion/armador-de-entradas.js';
import { LectorDeAcumuladosDrizzle } from '../infraestructura/persistencia/lector-de-acumulados.drizzle.js';
import { LectorDeDescuentosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-descuentos-de-calculo.drizzle.js';
import { asuetosDeLaEmpresa } from '../infraestructura/persistencia/semana-del-dia.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { calendarioLaboralDePlanilla, lectorDeCifras } from './cifras.js';

/** El armador de las entradas del motor: lo usan el cálculo de las planillas y lo que completa un séptimo. */
export const armadorDeEntradas = () =>
  new ArmadorDeEntradas({
    cifras: lectorDeCifras,
    calendario: calendarioLaboralDePlanilla,
    fiestas: new LectorDeFiestasDrizzle(),
    asuetosDeLaEmpresa,
    acumulados: new LectorDeAcumuladosDrizzle(),
    descuentos: new LectorDeDescuentosDeCalculoDrizzle(),
    datosPatronales: new RepositorioDeDatosPatronalesDrizzle(),
  });

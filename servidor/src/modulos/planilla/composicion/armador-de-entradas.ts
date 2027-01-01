import { ArmadorDeEntradas } from '../aplicacion/armador-de-entradas.js';
import { LectorDeAcumuladosDrizzle } from '../infraestructura/persistencia/lector-de-acumulados.drizzle.js';
import { LectorDeDescuentosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-descuentos-de-calculo.drizzle.js';
import { asuetosDeLaEmpresa } from '../infraestructura/persistencia/semana-del-dia.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { HistoriaDeLasComisiones } from '../aplicacion/historia-de-comisiones.js';
import { LectorDeComisionesGuardadasDrizzle } from '../infraestructura/persistencia/lector-de-comisiones-guardadas.drizzle.js';
import { calendarioLaboralDePlanilla, lectorDeCifras } from './cifras.js';

/** Lo de los días en que se ganaron las comisiones (PL-COM-d). */
export const historiaDeLasComisiones = () =>
  new HistoriaDeLasComisiones({
    guardadas: new LectorDeComisionesGuardadasDrizzle(),
    calendario: calendarioLaboralDePlanilla,
    fiestas: new LectorDeFiestasDrizzle(),
    asuetosDeLaEmpresa,
  });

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
    comisiones: historiaDeLasComisiones(),
  });

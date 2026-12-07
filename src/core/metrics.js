// Error metrics (all in the infinity norm), as listed in section 2.5 of the brief.
//   residual          r = b − A x̂,  ||r||∞
//   relative residual ||r||∞ / ||b||∞
//   forward error     ||x̂ − x*||∞   (and / ||x*||∞)   — needs a known reference x*
//   backward error    ||r||∞ / (||A||∞ ||x̂||∞ + ||b||∞)
import { matVec, normInfMat, normInfVec, subVec } from './matrix';
export function computeMetrics(A, b, x, xTrue) {
    const r = subVec(b, matVec(A, x));
    const rn = normInfVec(r);
    const bn = normInfVec(b);
    const den = normInfMat(A) * normInfVec(x) + bn;
    let fe = null, rfe = null;
    if (xTrue) {
        fe = normInfVec(subVec(x, xTrue));
        const tn = normInfVec(xTrue);
        rfe = tn > 0 ? fe / tn : null;
    }
    return {
        residual: rn,
        relResidual: bn > 0 ? rn / bn : null,
        forwardError: fe,
        relForwardError: rfe,
        backwardError: den > 0 ? rn / den : null,
    };
}

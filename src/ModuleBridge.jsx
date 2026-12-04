// Entrada do Module Federation: o App Shell carrega este expose (".") pelo remoteEntry.js.
import { createBridgeComponent } from '@module-federation/bridge-react/v19';
import Traceability from './Traceability.jsx';

export default createBridgeComponent({ rootComponent: Traceability });

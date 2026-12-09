import { InjectionToken } from '@angular/core';

import { environment } from '../../../environments/environment';

/** Base URL of the REST API, without a trailing slash, such as `http://localhost:8080/api`. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

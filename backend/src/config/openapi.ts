export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Campus Facilities & Equipment Reservation System API',
    version: '1.0.0',
    description: 'REST API for campus resource reservation, approvals, waitlists, calendar, and reporting.'
  },
  servers: [{ url: 'http://localhost:4000' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    }
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/health': { get: { summary: 'Health check', security: [], responses: { 200: { description: 'OK' } } } },
    '/api/auth/register': { post: { summary: 'Register a user', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['firstName', 'lastName', 'email', 'password'], properties: { firstName: { type: 'string' }, lastName: { type: 'string' }, email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 8 }, phoneNumber: { type: 'string' } } } } } }, responses: { 201: { description: 'Registered' } } } },
    '/api/auth/login': { post: { summary: 'Login', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'JWT token and user' } } } },
    '/api/resources': { get: { summary: 'Search resources' }, post: { summary: 'Create resource (admin)' } },
    '/api/resources/tree': { get: { summary: 'Resource hierarchy tree' } },
    '/api/resources/{id}': { get: { summary: 'Resource details' }, put: { summary: 'Update resource (admin)' } },
    '/api/reservations': { get: { summary: 'Admin reservation list' }, post: { summary: 'Create reservation' } },
    '/api/reservations/availability': { get: { summary: 'Check availability' } },
    '/api/reservations/my': { get: { summary: 'My reservations' } },
    '/api/approvals/pending': { get: { summary: 'Pending approvals' } },
    '/api/waitlists/join': { post: { summary: 'Join waitlist' } },
    '/api/calendar/events': { get: { summary: 'Calendar events' } },
    '/api/reports/utilization': { get: { summary: 'Utilization report' } }
  }
};

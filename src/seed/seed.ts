import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

// ── Entities ─────────────────────────────────────────────────────────────────
import { Movie } from '../movies/entities/movie.entity';
import { Room } from '../rooms/entities/room.entity';
import { Seat, SeatType } from '../rooms/entities/seat.entity';
import { Showtime } from '../showtimes/entities/showtime.entity';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { SeatHold } from '../seat-holds/entities/seat-hold.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Ticket } from '../tickets/entities/ticket.entity';
import { ValidRoles } from '../common/enums/valid-roles.enum';
import bcrypt from 'bcrypt';

// ── Connection ───────────────────────────────────────────────────────────────
const AppDataSource = new DataSource({
  type: 'postgres',
  // DATABASE_URL takes precedence, same as the app (see src/config/typeorm.config.ts)
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432'),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_DATABASE ?? 'cinema_db',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [Movie, Room, Seat, Showtime, Role, User, SeatHold, Reservation, Ticket],
  synchronize: true,
});

// Demo accounts. Passwords can be overridden through env vars for a deployed instance.
const SEED_USERS = [
  {
    email: 'admin@cinereserva.com',
    fullName: 'Admin CineReserva',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin123',
    roles: [ValidRoles.ADMIN],
  },
  {
    email: 'counter@cinereserva.com',
    fullName: 'Counter CineReserva',
    password: process.env.SEED_COUNTER_PASSWORD ?? 'Counter123',
    roles: [ValidRoles.COUNTER],
  },
  {
    email: 'customer@cinereserva.com',
    fullName: 'Customer CineReserva',
    password: process.env.SEED_CUSTOMER_PASSWORD ?? 'Customer123',
    roles: [ValidRoles.CUSTOMER],
  },
];

async function seedRolesAndUsers() {
  const roleRepo = AppDataSource.getRepository(Role);
  const userRepo = AppDataSource.getRepository(User);

  const roles: Record<string, Role> = {};
  for (const name of Object.values(ValidRoles)) {
    roles[name] = (await roleRepo.findOneBy({ name })) ?? (await roleRepo.save(roleRepo.create({ name })));
  }
  console.log(`  ✅ Roles: ${Object.keys(roles).join(', ')}`);

  for (const data of SEED_USERS) {
    if (await userRepo.findOneBy({ email: data.email })) {
      console.log(`  ⏭️  User already exists: ${data.email}`);
      continue;
    }
    await userRepo.save(
      userRepo.create({
        email: data.email,
        fullName: data.fullName,
        password: await bcrypt.hash(data.password, 10),
        roles: data.roles.map((r) => roles[r]),
      }),
    );
    console.log(`  ✅ User created: ${data.email}`);
  }
}

const MOVIES = [
  {
    title: 'Inception',
    synopsis: 'Un ladrón roba secretos a través de los sueños.',
    durationMinutes: 148,
    genre: 'Sci-Fi',
    rating: '+12',
  },
  {
    title: 'Interstellar',
    synopsis: 'Un grupo de astronautas viaja más allá de la galaxia.',
    durationMinutes: 169,
    genre: 'Sci-Fi',
    rating: 'TP',
  },
  {
    title: 'The Dark Knight',
    synopsis: 'Batman enfrenta al Joker en Gotham City.',
    durationMinutes: 152,
    genre: 'Acción',
    rating: '+12',
  },
  {
    title: 'Dune: Part Two',
    synopsis: 'Paul Atreides se une a los Fremen para vengar a su familia y decidir el futuro de Arrakis.',
    durationMinutes: 166,
    genre: 'Sci-Fi',
    rating: '+12',
  },
  {
    title: 'Oppenheimer',
    synopsis: 'La historia del físico que dirigió el desarrollo de la bomba atómica.',
    durationMinutes: 180,
    genre: 'Drama',
    rating: '+15',
  },
  {
    title: 'Spider-Man: Across the Spider-Verse',
    synopsis: 'Miles Morales viaja por el multiverso y se encuentra con otros Spider-People.',
    durationMinutes: 140,
    genre: 'Animación',
    rating: 'TP',
  },
  {
    title: 'Coco',
    synopsis: 'Miguel entra a la Tierra de los Muertos para descubrir la historia de su familia.',
    durationMinutes: 105,
    genre: 'Animación',
    rating: 'TP',
  },
  {
    title: 'Parasite',
    synopsis: 'Una familia pobre se infiltra poco a poco en la vida de una familia rica.',
    durationMinutes: 132,
    genre: 'Thriller',
    rating: '+15',
  },
];

// vipRows lists the 1-based rows whose seats are VIP
const ROOMS = [
  { name: 'Sala Principal', rows: 8, columns: 10, vipRows: [8], price: 15000 },
  { name: 'Sala 2', rows: 6, columns: 8, vipRows: [5, 6], price: 12000 },
  { name: 'Sala VIP', rows: 4, columns: 6, vipRows: [1, 2, 3, 4], price: 28000 },
];

// Showtimes are generated for the next SHOWTIME_DAYS days at these local hours (Bogotá, UTC-5).
// Slots are 3.5 hours apart so the longest movie fits without overlapping in the same room.
const SHOWTIME_DAYS = 14;
const SHOWTIME_HOURS = [14, 17.5, 21];
const BOGOTA_UTC_OFFSET_HOURS = 5;

async function seedMovies(): Promise<Movie[]> {
  const movieRepo = AppDataSource.getRepository(Movie);
  const movies: Movie[] = [];
  for (const data of MOVIES) {
    const existing = await movieRepo.findOneBy({ title: data.title });
    if (existing) {
      movies.push(existing);
      console.log(`  ⏭️  Movie already exists: ${data.title}`);
      continue;
    }
    movies.push(await movieRepo.save(movieRepo.create(data)));
    console.log(`  ✅ Movie created: ${data.title}`);
  }
  return movies;
}

async function seedRooms(): Promise<{ room: Room; price: number }[]> {
  const roomRepo = AppDataSource.getRepository(Room);
  const seatRepo = AppDataSource.getRepository(Seat);
  const rooms: { room: Room; price: number }[] = [];

  for (const data of ROOMS) {
    let room = await roomRepo.findOneBy({ name: data.name });
    if (room) {
      console.log(`  ⏭️  Room already exists: ${data.name}`);
    } else {
      room = await roomRepo.save(
        roomRepo.create({
          name: data.name,
          rows: data.rows,
          columns: data.columns,
          capacity: data.rows * data.columns,
        }),
      );
      const seats: Seat[] = [];
      for (let r = 1; r <= data.rows; r++) {
        for (let c = 1; c <= data.columns; c++) {
          seats.push(
            seatRepo.create({
              row: r,
              column: c,
              type: data.vipRows.includes(r) ? SeatType.VIP : SeatType.NORMAL,
              room,
            }),
          );
        }
      }
      await seatRepo.save(seats);
      console.log(`  ✅ Room created: ${data.name} (${seats.length} seats)`);
    }
    rooms.push({ room, price: data.price });
  }
  return rooms;
}

/** Idempotent: running the seed again only adds the showtimes that are missing. */
async function seedShowtimes(movies: Movie[], rooms: { room: Room; price: number }[]) {
  const showtimeRepo = AppDataSource.getRepository(Showtime);
  const now = new Date();
  // Midnight of today in Bogotá, expressed in UTC
  const bogotaNow = new Date(now.getTime() - BOGOTA_UTC_OFFSET_HOURS * 3_600_000);
  const todayUtc = Date.UTC(bogotaNow.getUTCFullYear(), bogotaNow.getUTCMonth(), bogotaNow.getUTCDate());

  let created = 0;
  for (let day = 0; day < SHOWTIME_DAYS; day++) {
    for (const [slot, hour] of SHOWTIME_HOURS.entries()) {
      for (const [roomIndex, { room, price }] of rooms.entries()) {
        const startTime = new Date(todayUtc + (day * 24 + hour + BOGOTA_UTC_OFFSET_HOURS) * 3_600_000);
        if (startTime <= now) continue;
        if (await showtimeRepo.findOneBy({ room: { id: room.id }, startTime })) continue;

        const movie = movies[(day + slot * rooms.length + roomIndex) % movies.length];
        await showtimeRepo.save(showtimeRepo.create({ movie, room, startTime, price }));
        created++;
      }
    }
  }
  console.log(`  ✅ Showtimes created: ${created} (next ${SHOWTIME_DAYS} days)`);
}

async function seed() {
  await AppDataSource.initialize();
  console.log('🗄️  Connected');

  await seedRolesAndUsers();

  const movies = await seedMovies();
  const rooms = await seedRooms();
  await seedShowtimes(movies, rooms);

  await AppDataSource.destroy();
  console.log('\n🎉 Seed completed');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});

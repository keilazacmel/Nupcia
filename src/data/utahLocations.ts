import { UtahTemple, VendorProfile } from '../domain/models';

export const UTAH_LDS_TEMPLES: UtahTemple[] = [
  {
    id: 'temple_provo_rock_canyon',
    name: 'Provo Utah Rock Canyon Temple',
    city: 'Provo, UT',
    lat: 40.26368,
    lng: -111.6398,
    region: 'Utah County',
    description: 'LDS temple in Provo with canyon and valley views.'
  },
  {
    id: 'temple_mount_timpanogos',
    name: 'Mount Timpanogos Utah Temple',
    city: 'American Fork, UT',
    lat: 40.39279,
    lng: -111.77059,
    region: 'Utah County',
    description: 'LDS temple in American Fork at the foot of Mount Timpanogos.'
  },
  {
    id: 'temple_draper',
    name: 'Draper Utah Temple',
    city: 'Draper, UT',
    lat: 40.49553,
    lng: -111.84054,
    region: 'Salt Lake Valley',
    description: 'LDS temple in Draper with panoramic valley views.'
  },
  {
    id: 'temple_jordan_river',
    name: 'Jordan River Utah Temple',
    city: 'South Jordan, UT',
    lat: 40.566,
    lng: -111.931,
    region: 'Salt Lake Valley',
    description: 'LDS temple in South Jordan in the Salt Lake Valley.'
  },
  {
    id: 'temple_oquirrh_mountain',
    name: 'Oquirrh Mountain Utah Temple',
    city: 'South Jordan, UT',
    lat: 40.551,
    lng: -111.988,
    region: 'Salt Lake Valley',
    description: 'LDS temple in South Jordan near the Oquirrh Mountains.'
  },
  {
    id: 'temple_salt_lake',
    name: 'Salt Lake Temple',
    city: 'Salt Lake City, UT',
    lat: 40.77044,
    lng: -111.8919,
    region: 'Salt Lake Valley',
    description: 'Historic LDS temple in downtown Salt Lake City.'
  },
  {
    id: 'temple_logan',
    name: 'Logan Utah Temple',
    city: 'Logan, UT',
    lat: 41.734,
    lng: -111.828,
    region: 'Cache Valley',
    description: 'Historic LDS temple in Cache Valley, Logan, Utah.'
  }
];

export const VERIFIED_UTAH_VENUES: VendorProfile[] = [
  {
    id: 'verified_venue_wadley_farms',
    ownerId: 'demo_user_utah',
    businessName: 'Wadley Farms',
    category: 'Venue',
    description:
      'Historic Lindon estate featuring a stone castle, event barn, and manicured gardens for classic or rustic-elegant weddings.',
    city: 'Lindon, UT',
    lat: 40.3433,
    lng: -111.721,
    coverageRadiusKm: 80,
    minPrice: 5200,
    maxPrice: 12000,
    styleTags: ['Classic', 'Garden', 'Romantic'],
    ratingAvg: 4.9,
    completedEventsCount: 140,
    published: true,
    verified: true
  },
  {
    id: 'verified_venue_thanksgiving_point',
    ownerId: 'demo_user_utah',
    businessName: 'Thanksgiving Point',
    category: 'Venue',
    description:
      'Lehi botanical gardens, outdoor lawns, and grand reception halls ideal for editorial and garden-style weddings.',
    city: 'Lehi, UT',
    lat: 40.4313,
    lng: -111.9026,
    coverageRadiusKm: 90,
    minPrice: 4800,
    maxPrice: 13500,
    styleTags: ['Garden', 'Editorial', 'Classic'],
    ratingAvg: 4.9,
    completedEventsCount: 185,
    published: true,
    verified: true
  },
  {
    id: 'verified_venue_sundance_resort',
    ownerId: 'demo_user_utah',
    businessName: 'Sundance Mountain Resort',
    category: 'Venue',
    description:
      'Provo Canyon alpine mountain resort with scenic venues, natural surroundings, and guest lodging for intimate or weekend weddings.',
    city: 'Sundance / Provo Canyon, UT',
    lat: 40.3913,
    lng: -111.5778,
    coverageRadiusKm: 95,
    minPrice: 6500,
    maxPrice: 16000,
    styleTags: ['Mountain', 'Editorial', 'Romantic'],
    ratingAvg: 4.9,
    completedEventsCount: 112,
    published: true,
    verified: true
  },
  {
    id: 'verified_venue_talonscove',
    ownerId: 'demo_user_utah',
    businessName: 'TalonsCove Golf Club',
    category: 'Venue',
    description:
      'Saratoga Springs reception club with panoramic Utah Lake and valley views—a convenient venue in northern Utah County.',
    city: 'Saratoga Springs, UT',
    lat: 40.3214,
    lng: -111.9013,
    coverageRadiusKm: 75,
    minPrice: 3200,
    maxPrice: 7800,
    styleTags: ['Modern', 'Classic', 'Minimalist'],
    ratingAvg: 4.8,
    completedEventsCount: 96,
    published: true,
    verified: true
  }
];

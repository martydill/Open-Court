// Dimensions shared by the visible trusses and their reflections on skin.
// The outer rows have a second fixture midway between each pair.
export const ROOF = 17.5, DROP = .55, INNER = 6.5, OUTER = 13, SPACING = 5, END = 20;

// Project the reflected viewing ray onto the plane of the lamps. At a
// distance the individual fixtures merge into broad strips of light.
// 'court' is relative to centre court, with the arena offset removed.
export const BANK_SHEEN = `
  if(uBanks>0.){
    vec3 surface=normalize(mix(gSoft,geometryNormal,.22*uFace));
    vec3 ray=reflect(-geometryViewDir,surface)*mat3(viewMatrix);
    vec2 roof=court+ray.xz*(${(ROOF-DROP).toFixed(2)}-world.y)/max(.24,ray.y);
    float across=abs(roof.x);
    float row=min(abs(across-${INNER.toFixed(1)}),abs(across-${OUTER.toFixed(1)}));
    float light=smoothstep(.24,.57,ray.y)*(1.-smoothstep(${END-2}.0,${END+4}.0,abs(roof.y)));
    float band=1.-smoothstep(.15,4.7-1.2*gSw,row);
    float close=smoothstep(.02,.32,uFace);
    if(uBanks>.9 && close>0.){
      float spacing=across<${(INNER+OUTER)/2}?${SPACING}.0:${SPACING/2};
      float along=abs(mod(roof.y+.5*spacing,spacing)-.5*spacing);
      float lens=1.-smoothstep(.38,1.65,length(vec2(row,along)));
      band=mix(band,.68*band+1.05*lens,close);
    }
    float edge=(1.-front)*(1.-front);
    float wet=gSw*(.6+.4*uHeat.y);
    float strength=(.022+.075*wet+.033*gLoad)*(.72+1.45*edge);
    reflectedLight.indirectSpecular+=vec3(.88,.95,1.)*strength*light*band*uBanks
      *bare*(1.-uClay)*(.35+.65*smoothstep(.02,.42,gCave));
  }
`;

// Three reserves four RGBA texels per bone. Each affine transform has a
// constant bottom row, so the first three texels can carry its translation
// in their alpha channels. Keep the stride for the controls after the bones.
export function poseTexture(skeleton, count) {
  skeleton.computeBoneTexture();
  const { boneTexture: texture, boneMatrices: pose } = skeleton;
  // Replays, hair and hand contact still read ordinary column-major matrices.
  const data = texture.image.data = new Float32Array(pose.length);
  let version = -1;
  skeleton.update = () => {
    if (version === texture.version) return;
    version = texture.version;
    data.set(pose);
    for (let i = 0; i < count * 16; i += 16) {
      data[i + 3] = pose[i + 12];
      data[i + 7] = pose[i + 13];
      data[i + 11] = pose[i + 14];
    }
  };
}

// The texture width is a multiple of four, so a bone never crosses a row.
export const READ_BONE = `
mat4 readBone(highp sampler2D bones, float index){
  int width=textureSize(bones,0).x, j=int(index+.5)*4;
  ivec2 at=ivec2(j%width,j/width);
  vec4 a=texelFetch(bones,at,0);
  vec4 b=texelFetch(bones,at+ivec2(1,0),0);
  vec4 c=texelFetch(bones,at+ivec2(2,0),0);
  return mat4(vec4(a.xyz,0.),vec4(b.xyz,0.),vec4(c.xyz,0.),vec4(a.w,b.w,c.w,1.));
}`;
